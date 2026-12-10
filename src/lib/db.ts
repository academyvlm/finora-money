import "server-only";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Local SQLite file (Node's built-in driver, no extra dependency).
 * Fine for a single server / VPS. On serverless hosts (e.g. Vercel) the disk is not persistent:
 * point DATABASE_PATH at a mounted volume, or swap this module for a hosted database.
 */
const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "finora.db");

const g = globalThis as unknown as { __csDb?: DatabaseSync };

const isBusy = (e: unknown) => {
  const code = (e as { errcode?: number }).errcode;
  return code === 5 || code === 6; // SQLITE_BUSY, SQLITE_LOCKED
};
const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * `next build` runs several workers at once and each opens the database. On a fresh disk (every Render deploy)
 * they race to switch to WAL and create the tables, and SQLite can answer "database is locked" without waiting.
 * Setup is idempotent, so on a busy/locked error close, wait a moment and try again.
 */
function open() {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (let attempt = 1; ; attempt++) {
    const db = new DatabaseSync(file, { timeout: 10_000 });
    try {
      setup(db);
      return db;
    } catch (e) {
      db.close();
      if (attempt >= 40 || !isBusy(e)) throw e;
      sleep(50 + Math.floor(Math.random() * 150) + attempt * 25);
    }
  }
}

/** ADD COLUMN that tolerates another build worker having just added the same column. */
function addColumn(db: DatabaseSync, table: string, column: string, def: string) {
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
  } catch (e) {
    if (!String((e as Error).message).includes("duplicate column")) throw e;
  }
}

function setup(db: DatabaseSync) {
  db.exec("PRAGMA busy_timeout = 10000; PRAGMA foreign_keys = ON;");

  const mode = (db.prepare("PRAGMA journal_mode").get() as { journal_mode: string } | undefined)?.journal_mode;
  if (mode !== "wal") {
    db.exec("PRAGMA journal_mode = WAL;");
  }

  const tables = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name),
  );

  if (!tables.has("customers") || !tables.has("payment_orders")) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS customers (
        phone      TEXT PRIMARY KEY,
        name       TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS otps (
        phone      TEXT PRIMARY KEY,
        code_hash  TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        attempts   INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS otp_sends (
        phone   TEXT NOT NULL,
        ip      TEXT,
        sent_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS otp_sends_phone ON otp_sends (phone, sent_at);
      CREATE INDEX IF NOT EXISTS otp_sends_ip ON otp_sends (ip, sent_at);

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        phone      TEXT NOT NULL REFERENCES customers (phone),
        expires_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS applications (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        ref                 TEXT NOT NULL UNIQUE,
        phone               TEXT NOT NULL REFERENCES customers (phone),
        data                TEXT NOT NULL,
        amount              INTEGER NOT NULL,
        status              TEXT NOT NULL DEFAULT 'submitted',
        fee_amount          INTEGER NOT NULL DEFAULT 0,
        payment_status      TEXT NOT NULL DEFAULT 'paid',
        payment_provider    TEXT,
        razorpay_order_id   TEXT,
        razorpay_payment_id TEXT,
        refund_id           TEXT,
        paid_at             TEXT,
        refunded_at         TEXT,
        created_at          TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS applications_phone ON applications (phone);

      CREATE TABLE IF NOT EXISTS payment_orders (
        order_id     TEXT PRIMARY KEY,
        phone        TEXT NOT NULL,
        amount_paise INTEGER NOT NULL,
        provider     TEXT NOT NULL,
        status       TEXT NOT NULL DEFAULT 'created',
        payment_id   TEXT,
        created_at   TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS payment_orders_phone ON payment_orders (phone);

      CREATE TABLE IF NOT EXISTS messages (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        kind       TEXT NOT NULL,
        ref        TEXT NOT NULL UNIQUE,
        data       TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  // Safe schema migration for existing SQLite databases created before payment tracking was added.
  const cols = new Set((db.prepare("PRAGMA table_info(applications)").all() as { name: string }[]).map((c) => c.name));
  const missing: [string, string][] = [
    ["fee_amount", "INTEGER NOT NULL DEFAULT 0"],
    ["payment_status", "TEXT NOT NULL DEFAULT 'paid'"],
    ["payment_provider", "TEXT"],
    ["razorpay_order_id", "TEXT"],
    ["razorpay_payment_id", "TEXT"],
    ["refund_id", "TEXT"],
    ["paid_at", "TEXT"],
    ["refunded_at", "TEXT"],
  ];
  let migrated = false;
  for (const [name, def] of missing) {
    if (!cols.has(name)) {
      addColumn(db, "applications", name, def);
      migrated = true;
    }
  }
  if (migrated || !tables.has("payment_orders")) {
    db.exec(
      "CREATE UNIQUE INDEX IF NOT EXISTS applications_payment_id ON applications (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL",
    );
  }

  // Admin security: server-side sessions (revocable) and a log of every login attempt (rate limiting + audit).
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      cred_tag   TEXT NOT NULL,
      ip         TEXT,
      user_agent TEXT,
      created_at INTEGER NOT NULL,
      last_seen  INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_login_attempts (
      id    INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      ip    TEXT NOT NULL,
      ok    INTEGER NOT NULL,
      at    INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_login_attempts_ip ON admin_login_attempts (ip, at);
    CREATE INDEX IF NOT EXISTS admin_login_attempts_at ON admin_login_attempts (at);

    -- Admin-editable settings (business details, loan figures, security policy, admin account), one JSON value per key.
    CREATE TABLE IF NOT EXISTS settings (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- Unfinished application forms, saved after each step so a returning customer continues where they stopped.
    -- Deleted when the application is paid and submitted.
    -- Live selfie (taken during the application) and KYC documents uploaded from the dashboard.
    -- One file per customer per kind; uploading again replaces it.
    CREATE TABLE IF NOT EXISTS documents (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      phone      TEXT NOT NULL,
      kind       TEXT NOT NULL,
      file_name  TEXT NOT NULL,
      mime       TEXT NOT NULL,
      size       INTEGER NOT NULL,
      data       BLOB NOT NULL,
      created_at INTEGER NOT NULL,
      UNIQUE (phone, kind)
    );

    CREATE TABLE IF NOT EXISTS drafts (
      phone      TEXT PRIMARY KEY,
      data       TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  // Keep the form details with each payment order, so customers who stop at the payment step are still visible to admins.
  const orderCols = new Set((db.prepare("PRAGMA table_info(payment_orders)").all() as { name: string }[]).map((c) => c.name));
  if (!orderCols.has("data")) addColumn(db, "payment_orders", "data", "TEXT");
}

// Reuse one connection across hot reloads in dev.
export const db = (g.__csDb ??= open());
