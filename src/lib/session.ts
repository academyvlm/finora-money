import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "./db";

const COOKIE = "fm_session";
const MAX_AGE = 30 * 24 * 3600; // 30 days

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** Creates a server-side session for a verified mobile number and sets an httpOnly cookie. */
export async function startSession(phone: string, name?: string) {
  db.prepare(
    `INSERT INTO customers (phone, name) VALUES (?, ?)
     ON CONFLICT (phone) DO UPDATE SET name = COALESCE(excluded.name, customers.name)`,
  ).run(phone, name ?? null);

  const token = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions (token_hash, phone, expires_at) VALUES (?, ?, ?)").run(sha(token), phone, Date.now() + MAX_AGE * 1000);
  db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(token));
  store.delete(COOKIE);
}

export type Customer = { phone: string; name: string | null };

/** Data Access Layer: the only place that turns the cookie into a customer. */
export async function getCustomer(): Promise<Customer | null> {
  await connection(); // session validity depends on the current time: always evaluate per request
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT c.phone, c.name FROM sessions s JOIN customers c ON c.phone = s.phone
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha(token), Date.now()) as Customer | undefined;
  return row ? { phone: row.phone, name: row.name } : null;
}

export async function requireCustomer(): Promise<Customer> {
  const c = await getCustomer();
  if (!c) redirect("/login");
  return c;
}
