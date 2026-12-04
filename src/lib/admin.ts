import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "./db";
import { readAdminAccount, readSecurity, writeSetting, type AdminAccount } from "./settings";

/*
 * Admin authentication.
 * - One admin account. Set from Admin → Settings (stored with a scrypt hash); until then it comes from
 *   ADMIN_EMAIL + ADMIN_PASSWORD, or a dev-only default. Production refuses weak or missing settings.
 * - Login attempts are rate limited per IP and for the account as a whole (limits in Admin → Settings).
 * - Sessions are random tokens stored server-side (hashed): logout and expiry really revoke them,
 *   and changing the email or password signs every session out.
 */

const PROD = process.env.NODE_ENV === "production";
// __Host- cookies must be Secure, Path=/ and have no Domain, so no subdomain or plain-HTTP page can set or read them.
const COOKIE = PROD ? "__Host-fm_admin" : "fm_admin";
const TOUCH_EVERY_MS = 60_000; // refresh last_seen at most once a minute
const LOG_KEEP_MS = 90 * 24 * 3600_000; // keep the login log for 90 days
const MIN_ENV_PASSWORD = 12;

const DEV_EMAIL = "admin@finoramoney.in";
const DEV_PASSWORD = "finora-admin";
export const ADMIN_DEV_LOGIN = { email: DEV_EMAIL, password: DEV_PASSWORD };

const sha = (s: string) => createHash("sha256").update(s).digest();
const shaHex = (s: string) => createHash("sha256").update(s).digest("hex");

/* ───────── Password hashing (scrypt) ───────── */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function verifyHash(password: string, stored: string): boolean {
  const [alg, N, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = scryptSync(password, Buffer.from(salt, "base64"), expected.length, { N: +N, r: +r, p: +p });
  return timingSafeEqual(actual, expected);
}

/* ───────── The admin account ───────── */

type Cred = {
  email: string;
  name: string;
  source: "settings" | "env" | "dev";
  verify: (password: string) => boolean;
  secret: string; // material that changes when the password changes (ties sessions to it)
};

/** True on a dev machine with no admin account configured anywhere, so the default login applies. */
export const adminDevFallback = () => !PROD && !readAdminAccount() && !(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);

/** Why admin login is unavailable, or null when it is ready. */
export function adminConfigProblem(): string | null {
  if (!PROD) return null;
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
    return "Set SESSION_SECRET (at least 32 characters, e.g. openssl rand -base64 32).";
  if (readAdminAccount()) return null;
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) return "Set ADMIN_EMAIL and ADMIN_PASSWORD in your environment variables.";
  if (process.env.ADMIN_PASSWORD.length < MIN_ENV_PASSWORD) return `ADMIN_PASSWORD must be at least ${MIN_ENV_PASSWORD} characters.`;
  return null;
}

function credentials(): Cred | null {
  if (adminConfigProblem()) return null;
  const saved = readAdminAccount();
  if (saved) {
    return { email: saved.email, name: saved.name || "Admin", source: "settings", verify: (pw) => verifyHash(pw, saved.passwordHash), secret: saved.passwordHash };
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const plain = (expected: string) => (pw: string) => timingSafeEqual(sha(pw), sha(expected));
  if (email && password) return { email, name: "Admin", source: "env", verify: plain(password), secret: password };
  if (PROD) return null;
  return { email: DEV_EMAIL, name: "Admin", source: "dev", verify: plain(DEV_PASSWORD), secret: DEV_PASSWORD };
}

/** Ties sessions to the current credentials: change either one and old sessions stop working. */
function credTag(c: Cred) {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "dev-admin-secret").update(`admin:${c.email}:${c.secret}`).digest("hex");
}

/**
 * The caller's IP. Uses x-real-ip, else the LAST x-forwarded-for entry (the one added by your own proxy);
 * the first entry is written by the client and can be faked to dodge per-IP limits.
 * Set TRUSTED_PROXY_HOPS if more than one proxy sits in front of the app.
 */
export async function requestIp(): Promise<string> {
  const h = await headers();
  const real = h.get("x-real-ip")?.trim();
  if (real) return real;
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
  return chain[chain.length - hops] ?? chain[0] ?? "unknown";
}

/* ───────── Rate limiting ───────── */

function failuresSince(where: string, args: (string | number)[], since: number) {
  return db.prepare(`SELECT COUNT(*) AS n, MIN(at) AS first FROM admin_login_attempts WHERE ok = 0 AND at > ? ${where}`).get(since, ...args) as {
    n: number;
    first: number | null;
  };
}

/** This IP's failures in the window. A successful login from the IP clears its earlier failures. */
function ipFailures(ip: string, now: number, windowMs: number) {
  const lastOk = (db.prepare("SELECT MAX(at) AS t FROM admin_login_attempts WHERE ok = 1 AND ip = ?").get(ip) as { t: number | null }).t ?? 0;
  return failuresSince("AND ip = ?", [ip], Math.max(now - windowMs, lastOk));
}

/** Milliseconds until this IP may try a password again, or 0 when it is allowed. */
function lockedFor(ip: string, now: number): number {
  const sec = readSecurity();
  const windowMs = sec.lockMinutes * 60_000;
  const byIp = ipFailures(ip, now, windowMs);
  if (byIp.n >= sec.maxFailsPerIp && byIp.first) return byIp.first + windowMs - now;
  const all = failuresSince("", [], now - windowMs);
  if (all.n >= sec.maxFailsAccount && all.first) return all.first + windowMs - now;
  return 0;
}

function recordAttempt(email: string, ip: string, ok: boolean, now: number) {
  db.prepare("INSERT INTO admin_login_attempts (email, ip, ok, at) VALUES (?, ?, ?, ?)").run(email.slice(0, 254), ip, ok ? 1 : 0, now);
  db.prepare("DELETE FROM admin_login_attempts WHERE at < ?").run(now - LOG_KEEP_MS);
}

const lockMessage = (ms: number) => `Too many failed attempts. Try again in ${Math.max(1, Math.ceil(ms / 60_000))} minute(s).`;

/**
 * Checks a password against the admin account under the rate limit, and records the attempt.
 * Used for login and to confirm the current password before account changes.
 */
async function checkPassword(email: string, password: string): Promise<{ ok: true; cred: Cred; ip: string } | { ok: false; error: string }> {
  const now = Date.now();
  const ip = await requestIp();
  if (adminConfigProblem()) return { ok: false, error: "Admin login is not configured on this server." };

  const wait = lockedFor(ip, now);
  // Blocked attempts are not checked at all, so a locked-out attacker learns nothing.
  if (wait > 0) return { ok: false, error: lockMessage(wait) };

  const c = credentials();
  // Always run both checks so timing does not reveal which one was wrong.
  const emailOk = !!c && timingSafeEqual(sha(email), sha(c.email));
  const passOk = !!c && c.verify(password);
  if (emailOk && passOk && c) {
    recordAttempt(email, ip, true, now);
    return { ok: true, cred: c, ip };
  }

  recordAttempt(email || "(empty)", ip, false, now);
  await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
  const sec = readSecurity();
  const left = sec.maxFailsPerIp - ipFailures(ip, now, sec.lockMinutes * 60_000).n;
  if (left <= 0) {
    console.warn(`[admin] login locked for IP ${ip} after ${sec.maxFailsPerIp} failed attempts`);
    return { ok: false, error: lockMessage(sec.lockMinutes * 60_000) };
  }
  return {
    ok: false,
    error: left <= 2 ? `Incorrect email or password. ${left} attempt(s) left before a ${sec.lockMinutes}-minute lock.` : "Incorrect email or password.",
  };
}

export type AdminResult = { ok: true } | { ok: false; error: string };

export async function attemptAdminLogin(emailRaw: string, passwordRaw: string): Promise<AdminResult> {
  const email = String(emailRaw ?? "").trim().toLowerCase().slice(0, 254);
  const password = String(passwordRaw ?? "").slice(0, 256);
  const res = await checkPassword(email, password);
  if (!res.ok) return res;
  await createSession(res.cred, res.ip);
  console.info(`[admin] login from ${res.ip}`);
  return { ok: true };
}

/* ───────── Sessions ───────── */

async function createSession(c: Cred, ip: string) {
  const now = Date.now();
  const sec = readSecurity();
  const token = randomBytes(32).toString("base64url");
  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  db.prepare(
    "INSERT INTO admin_sessions (token_hash, cred_tag, ip, user_agent, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(shaHex(token), credTag(c), ip, ua, now, now, now + sec.sessionHours * 3600_000);
  db.prepare("DELETE FROM admin_sessions WHERE expires_at < ? OR last_seen < ?").run(now, now - sec.idleMinutes * 60_000);

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: PROD,
    sameSite: "strict",
    path: "/",
    maxAge: sec.sessionHours * 3600,
  });
}

export async function endAdminSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(shaHex(token));
  jar.delete(COOKIE);
}

export type AdminProfile = { name: string; email: string; source: Cred["source"] };

/** The signed-in admin, or null. Expired, idle, or credential-changed sessions are deleted. */
export async function currentAdmin(): Promise<AdminProfile | null> {
  await connection();
  const c = credentials();
  if (!c) return null;
  const token = (await cookies()).get(COOKIE)?.value ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  const now = Date.now();
  const sec = readSecurity();
  const row = db.prepare("SELECT cred_tag, last_seen, created_at, expires_at FROM admin_sessions WHERE token_hash = ?").get(shaHex(token)) as
    | { cred_tag: string; last_seen: number; created_at: number; expires_at: number }
    | undefined;
  if (!row) return null;

  const tagOk = row.cred_tag.length === 64 && timingSafeEqual(Buffer.from(row.cred_tag, "hex"), Buffer.from(credTag(c), "hex"));
  // Lifetimes are re-checked against the current policy, so shortening them in Settings applies to open sessions.
  const expired = row.expires_at < now || row.created_at + sec.sessionHours * 3600_000 < now || row.last_seen < now - sec.idleMinutes * 60_000;
  if (!tagOk || expired) {
    db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(shaHex(token));
    return null;
  }
  if (now - row.last_seen > TOUCH_EVERY_MS) {
    db.prepare("UPDATE admin_sessions SET last_seen = ? WHERE token_hash = ?").run(now, shaHex(token));
  }
  return { name: c.name, email: c.email, source: c.source };
}

export const isAdminSession = async () => (await currentAdmin()) !== null;

/** For admin pages: the signed-in admin, or a redirect to the login page. */
export async function requireAdmin(): Promise<AdminProfile> {
  const me = await currentAdmin();
  if (!me) redirect("/admin/login");
  return me;
}

/** Signs out every admin session, everywhere. */
export function endAllAdminSessions() {
  db.prepare("DELETE FROM admin_sessions").run();
}

export function activeAdminSessions(): number {
  const now = Date.now();
  const sec = readSecurity();
  return (
    db.prepare("SELECT COUNT(*) AS n FROM admin_sessions WHERE expires_at > ? AND last_seen > ?").get(now, now - sec.idleMinutes * 60_000) as {
      n: number;
    }
  ).n;
}

/* ───────── Account changes (Settings) ───────── */

/**
 * Updates the admin name, email and/or password after confirming the current password (rate limited).
 * Saves to settings with a scrypt hash, signs out every other session, and keeps this one signed in.
 */
export async function updateAdminAccount(input: {
  currentPassword: string;
  name: string;
  email: string;
  newPassword?: string;
}): Promise<AdminResult> {
  const me = await currentAdmin();
  if (!me) return { ok: false, error: "Your session has expired. Please log in again." };

  const current = String(input.currentPassword ?? "").slice(0, 256);
  const check = await checkPassword(me.email, current);
  if (!check.ok) return { ok: false, error: check.error.replace("Incorrect email or password", "Current password is incorrect") };

  const saved = readAdminAccount();
  const account: AdminAccount = {
    email: input.email,
    name: input.name,
    // Keep the existing hash, or hash the current password the first time the account moves into settings.
    passwordHash: input.newPassword ? hashPassword(input.newPassword) : (saved?.passwordHash ?? hashPassword(current)),
    updatedAt: Date.now(),
  };
  writeSetting("admin_account", account);

  // The session tag depends on email + password material, so re-issue this session and drop all others.
  endAllAdminSessions();
  const fresh = credentials();
  if (fresh) await createSession(fresh, check.ip);
  console.info(`[admin] account details changed from ${check.ip}; other sessions signed out`);
  return { ok: true };
}

/* ───────── Audit (shown in the panel so an unknown login is noticed) ───────── */

export function failedAdminLoginsSince(hours: number): number {
  return failuresSince("", [], Date.now() - hours * 3600_000).n;
}

export type AdminLoginEvent = { ip: string; ok: boolean; at: string; email: string };

export function recentAdminLogins(limit = 25): AdminLoginEvent[] {
  return (
    db.prepare("SELECT email, ip, ok, at FROM admin_login_attempts ORDER BY at DESC LIMIT ?").all(limit) as {
      email: string;
      ip: string;
      ok: number;
      at: number;
    }[]
  ).map((r) => ({ email: r.email, ip: r.ip, ok: r.ok === 1, at: new Date(r.at).toISOString() }));
}
