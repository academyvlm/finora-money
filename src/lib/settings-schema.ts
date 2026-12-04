// Validation for admin-editable settings. Shared by the settings forms (browser) and server actions,
// so both enforce the same rules. No server-only imports here.
import type { Business, Loan } from "@/config/site";

export type SecuritySettings = {
  sessionHours: number; // absolute admin session lifetime
  idleMinutes: number; // signed out after this long without activity
  maxFailsPerIp: number; // wrong passwords from one IP before it is locked
  lockMinutes: number; // how long a lock lasts (also the counting window)
  maxFailsAccount: number; // wrong passwords from all IPs before every login pauses
};

export const SECURITY_DEFAULTS: SecuritySettings = {
  sessionHours: 8,
  idleMinutes: 60,
  maxFailsPerIp: 5,
  lockMinutes: 15,
  maxFailsAccount: 20,
};

export const SECURITY_LIMITS: Record<keyof SecuritySettings, [min: number, max: number]> = {
  sessionHours: [1, 24],
  idleMinutes: [5, 240],
  maxFailsPerIp: [3, 10],
  lockMinutes: [5, 120],
  maxFailsAccount: [10, 100],
};

export const MIN_ADMIN_PASSWORD = 12;

type Raw = Record<string, unknown>;
type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

const str = (raw: Raw, k: string) => String(raw[k] ?? "").trim();
const num = (raw: Raw, k: string) => {
  const v = str(raw, k).replace(/[,\s₹%]/g, "");
  return v === "" ? NaN : Number(v);
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateBusiness(raw: Raw): Result<Business> {
  const phone = str(raw, "phone");
  const whatsapp = str(raw, "whatsapp").replace(/\D/g, "");
  const email = str(raw, "email").toLowerCase();
  const hours = str(raw, "hours");
  const street = str(raw, "street");
  const city = str(raw, "city");
  const state = str(raw, "state");
  const pin = str(raw, "pin").replace(/\D/g, "");

  const phoneDigits = phone.replace(/\D/g, "");
  if (!/^[+\d][\d\s-]*$/.test(phone) || phoneDigits.length < 10 || phoneDigits.length > 13)
    return { error: "Phone number should look like +91 90000 00000." };
  if (whatsapp.length < 11 || whatsapp.length > 13) return { error: "WhatsApp number must include the country code, e.g. 919000000000." };
  if (!EMAIL_RE.test(email) || email.length > 120) return { error: "Please enter a valid support email." };
  if (hours.length < 3 || hours.length > 80) return { error: "Office hours should be 3–80 characters." };
  if (street.length < 3 || street.length > 160) return { error: "Street address should be 3–160 characters." };
  if (city.length < 2 || city.length > 60) return { error: "Please enter the city." };
  if (state.length < 2 || state.length > 60) return { error: "Please enter the state." };
  if (!/^\d{6}$/.test(pin)) return { error: "PIN code must be 6 digits." };

  return { data: { phone, whatsapp, email, hours, address: { street, city, state, pin } } };
}

export function validateLoan(raw: Raw): Result<Loan> {
  const minAmount = num(raw, "minAmount");
  const maxAmount = num(raw, "maxAmount");
  const minRate = num(raw, "minRate");
  const maxRate = num(raw, "maxRate");
  const minTenure = num(raw, "minTenure");
  const maxTenure = num(raw, "maxTenure");
  const feeBelow = num(raw, "feeBelow");
  const feeAbove = num(raw, "feeAbove");
  const feeSlab = num(raw, "feeSlab");
  const feeGst = num(raw, "feeGst");
  const processingFeeRange = str(raw, "processingFeeRange");
  const processingFee = str(raw, "processingFee");

  const int = (n: number) => Number.isInteger(n);
  if (!int(minAmount) || minAmount < 1_000) return { error: "Minimum loan amount must be a whole number of at least ₹1,000." };
  if (!int(maxAmount) || maxAmount > 1_00_00_000) return { error: "Maximum loan amount must be a whole number up to ₹1 crore." };
  if (minAmount >= maxAmount) return { error: "Minimum loan amount must be less than the maximum." };
  if (!(minRate > 0 && minRate <= 60) || !(maxRate > 0 && maxRate <= 60)) return { error: "Interest rates must be between 0% and 60% p.a." };
  if (minRate > maxRate) return { error: "Minimum interest rate cannot be higher than the maximum." };
  if (!int(minTenure) || !int(maxTenure) || minTenure < 1 || maxTenure > 360) return { error: "Tenure must be whole months between 1 and 360." };
  if (minTenure > maxTenure) return { error: "Minimum tenure cannot be longer than the maximum." };
  if (![feeBelow, feeAbove].every((f) => int(f) && f >= 1 && f <= 10_000)) return { error: "Application fees must be whole numbers between ₹1 and ₹10,000." };
  if (!int(feeSlab) || feeSlab <= minAmount || feeSlab > maxAmount) return { error: "Fee slab amount must be a whole number above the minimum and up to the maximum loan amount." };
  if (!(feeGst >= 0 && feeGst <= 50)) return { error: "GST on the application fee must be between 0% and 50%." };
  if (processingFeeRange.length < 1 || processingFeeRange.length > 30) return { error: "Processing fee headline should be 1–30 characters." };
  if (processingFee.length < 5 || processingFee.length > 200) return { error: "Processing fee details should be 5–200 characters." };

  return {
    data: {
      minAmount,
      maxAmount,
      minRate: Math.round(minRate * 100) / 100,
      maxRate: Math.round(maxRate * 100) / 100,
      minTenure,
      maxTenure,
      feeBelow,
      feeAbove,
      feeSlab,
      feeGst: Math.round(feeGst * 100) / 100,
      processingFeeRange,
      processingFee,
    },
  };
}

const SECURITY_LABELS: Record<keyof SecuritySettings, string> = {
  sessionHours: "Session length",
  idleMinutes: "Idle timeout",
  maxFailsPerIp: "Wrong passwords per IP",
  lockMinutes: "Lock duration",
  maxFailsAccount: "Wrong passwords from all IPs",
};

export function validateSecurity(raw: Raw): Result<SecuritySettings> {
  const out = {} as SecuritySettings;
  for (const k of Object.keys(SECURITY_LIMITS) as (keyof SecuritySettings)[]) {
    const v = num(raw, k);
    const [min, max] = SECURITY_LIMITS[k];
    if (!Number.isInteger(v) || v < min || v > max) return { error: `${SECURITY_LABELS[k]} must be a whole number from ${min} to ${max}.` };
    out[k] = v;
  }
  if (out.idleMinutes > out.sessionHours * 60) return { error: "Idle timeout cannot be longer than the session length." };
  if (out.maxFailsAccount < out.maxFailsPerIp) return { error: "The all-IPs limit must be at least the per-IP limit." };
  return { data: out };
}

export function checkNewPassword(next: string, confirm: string): string {
  if (next.length < MIN_ADMIN_PASSWORD) return `New password must be at least ${MIN_ADMIN_PASSWORD} characters.`;
  if (next.length > 256) return "New password is too long.";
  if (!/[a-zA-Z]/.test(next) || !/\d/.test(next)) return "New password must contain letters and numbers.";
  if (next !== confirm) return "New passwords do not match.";
  return "";
}
