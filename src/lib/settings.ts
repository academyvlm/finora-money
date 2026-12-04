import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { BUSINESS_DEFAULTS, LOAN_DEFAULTS, SITE, type Business, type Loan, type Site } from "@/config/site";
import { db } from "./db";
import { SECURITY_DEFAULTS, type SecuritySettings } from "./settings-schema";

/** Cache tag for everything derived from site settings. Saving a setting calls updateTag(SITE_TAG). */
export const SITE_TAG = "site-settings";

type Key = "business" | "loan" | "security" | "admin_account";

function read<T>(key: Key): Partial<T> | null {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value) as Partial<T>;
  } catch {
    return null;
  }
}

export function writeSetting(key: Key, value: unknown) {
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(key, JSON.stringify(value), Date.now());
}

/** When each settings group was last saved (ms), for "Last updated" labels. */
export function settingsUpdatedAt(): Partial<Record<Key, number>> {
  const rows = db.prepare("SELECT key, updated_at FROM settings").all() as { key: Key; updated_at: number }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.updated_at]));
}

export function readBusiness(): Business {
  const s = read<Business>("business");
  return { ...BUSINESS_DEFAULTS, ...s, address: { ...BUSINESS_DEFAULTS.address, ...s?.address } };
}

export function readLoan(): Loan {
  return { ...LOAN_DEFAULTS, ...read<Loan>("loan") };
}

export function readSecurity(): SecuritySettings {
  return { ...SECURITY_DEFAULTS, ...read<SecuritySettings>("security") };
}

export type AdminAccount = { email: string; name: string; passwordHash: string; updatedAt: number };

export function readAdminAccount(): AdminAccount | null {
  const a = read<AdminAccount>("admin_account");
  return a?.email && a.passwordHash ? (a as AdminAccount) : null;
}

/**
 * The live site details: fixed identity from config + admin-edited business details and loan figures.
 * Cached (part of each page's static shell) until an admin saves settings.
 */
export async function getSite(): Promise<Site> {
  "use cache";
  cacheLife("max");
  cacheTag(SITE_TAG);
  return { ...SITE, ...readBusiness(), ...readLoan() };
}
