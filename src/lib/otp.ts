import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { demoMode } from "./demo";

const TTL_MS = 5 * 60_000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 30_000;
const MAX_PER_PHONE_HOUR = 5;
const MAX_PER_IP_HOUR = 20;

const hash = (phone: string, code: string) =>
  createHash("sha256").update(`${process.env.SESSION_SECRET ?? "dev"}:${phone}:${code}`).digest();

export const smsConfigured = () => Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);

/** In development (or DEMO_MODE) without an SMS provider the code is shown on screen so the flow can be tested. */
export const devOtpVisible = () => !smsConfigured() && (process.env.NODE_ENV !== "production" || demoMode());

export type SendResult = { ok: true; devCode?: string } | { ok: false; error: string };

export async function sendOtp(phone: string, ip: string): Promise<SendResult> {
  const now = Date.now();
  const hourAgo = now - 3_600_000;

  const last = db.prepare("SELECT MAX(sent_at) AS t FROM otp_sends WHERE phone = ?").get(phone) as { t: number | null };
  if (last.t && now - last.t < RESEND_GAP_MS) {
    return { ok: false, error: `Please wait ${Math.ceil((RESEND_GAP_MS - (now - last.t)) / 1000)} seconds before requesting a new OTP.` };
  }
  const byPhone = db.prepare("SELECT COUNT(*) AS n FROM otp_sends WHERE phone = ? AND sent_at > ?").get(phone, hourAgo) as { n: number };
  const byIp = db.prepare("SELECT COUNT(*) AS n FROM otp_sends WHERE ip = ? AND sent_at > ?").get(ip, hourAgo) as { n: number };
  if (byPhone.n >= MAX_PER_PHONE_HOUR || byIp.n >= MAX_PER_IP_HOUR) {
    return { ok: false, error: "Too many OTP requests. Please try again in an hour." };
  }

  if (!smsConfigured() && process.env.NODE_ENV === "production" && !demoMode()) {
    console.error("OTP requested but MSG91_AUTH_KEY / MSG91_TEMPLATE_ID are not set");
    return { ok: false, error: "OTP service is unavailable right now. Please call or WhatsApp us." };
  }

  const code = String(randomInt(100000, 1000000));

  if (smsConfigured()) {
    try {
      // MSG91 Flow API. The DLT-approved template must contain a variable named `otp`.
      const res = await fetch("https://control.msg91.com/api/v5/flow", {
        method: "POST",
        headers: { "Content-Type": "application/json", authkey: process.env.MSG91_AUTH_KEY! },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID,
          short_url: "0",
          recipients: [{ mobiles: `91${phone}`, otp: code }],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`MSG91 responded ${res.status}`);
    } catch (e) {
      console.error("sendOtp failed", e);
      return { ok: false, error: "Could not send OTP. Please try again." };
    }
  }

  db.prepare(
    `INSERT INTO otps (phone, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0)
     ON CONFLICT (phone) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0`,
  ).run(phone, hash(phone, code).toString("hex"), now + TTL_MS);
  db.prepare("INSERT INTO otp_sends (phone, ip, sent_at) VALUES (?, ?, ?)").run(phone, ip, now);
  db.prepare("DELETE FROM otp_sends WHERE sent_at < ?").run(now - 86_400_000);

  if (!smsConfigured()) console.info(`[dev] OTP for ${phone}: ${code}`);
  return { ok: true, devCode: devOtpVisible() ? code : undefined };
}

export function verifyOtp(phone: string, code: string): { ok: true } | { ok: false; error: string } {
  const row = db.prepare("SELECT code_hash, expires_at, attempts FROM otps WHERE phone = ?").get(phone) as
    | { code_hash: string; expires_at: number; attempts: number }
    | undefined;
  if (!row || row.expires_at < Date.now()) return { ok: false, error: "OTP has expired. Please request a new one." };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, error: "Too many wrong attempts. Please request a new OTP." };

  const match = /^\d{6}$/.test(code) && timingSafeEqual(Buffer.from(row.code_hash, "hex"), hash(phone, code));
  if (!match) {
    db.prepare("UPDATE otps SET attempts = attempts + 1 WHERE phone = ?").run(phone);
    const left = MAX_ATTEMPTS - row.attempts - 1;
    return { ok: false, error: left > 0 ? `Incorrect OTP. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many wrong attempts. Please request a new OTP." };
  }
  db.prepare("DELETE FROM otps WHERE phone = ?").run(phone);
  return { ok: true };
}
