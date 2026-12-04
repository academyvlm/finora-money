"use server";

import { updateTag } from "next/cache";
import { currentAdmin, updateAdminAccount } from "@/lib/admin";
import { SITE_TAG, writeSetting } from "@/lib/settings";
import { checkNewPassword, validateBusiness, validateLoan, validateSecurity } from "@/lib/settings-schema";

export type SettingsResult = { ok: true; message: string } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const expired: SettingsResult = { ok: false, error: "Your session has expired. Please log in again." };

/** Contact details shown across the website. Takes effect immediately on every page. */
export async function saveBusinessSettings(raw: Record<string, unknown>): Promise<SettingsResult> {
  if (!(await currentAdmin())) return expired;
  const { data, error } = validateBusiness(raw);
  if (!data) return { ok: false, error };
  writeSetting("business", data);
  updateTag(SITE_TAG);
  return { ok: true, message: "Business details saved. The website now shows the new details." };
}

/** Loan amounts, rates, tenure and the application fee used across the website and in the apply flow. */
export async function saveLoanSettings(raw: Record<string, unknown>): Promise<SettingsResult> {
  if (!(await currentAdmin())) return expired;
  const { data, error } = validateLoan(raw);
  if (!data) return { ok: false, error };
  writeSetting("loan", data);
  updateTag(SITE_TAG);
  return { ok: true, message: "Loan figures saved. New applications use these figures from now on." };
}

export async function saveSecuritySettings(raw: Record<string, unknown>): Promise<SettingsResult> {
  if (!(await currentAdmin())) return expired;
  const { data, error } = validateSecurity(raw);
  if (!data) return { ok: false, error };
  writeSetting("security", data);
  return { ok: true, message: "Security settings saved." };
}

/** Name, login email and (optionally) password. Always requires the current password. */
export async function saveAccountSettings(raw: Record<string, unknown>): Promise<SettingsResult> {
  const name = String(raw.name ?? "").trim();
  const email = String(raw.email ?? "").trim().toLowerCase();
  const currentPassword = String(raw.currentPassword ?? "");
  const newPassword = String(raw.newPassword ?? "");
  const confirmPassword = String(raw.confirmPassword ?? "");

  if (name.length < 2 || name.length > 60) return { ok: false, error: "Name should be 2–60 characters." };
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, error: "Please enter a valid login email." };
  if (!currentPassword) return { ok: false, error: "Enter your current password to save changes." };
  if (newPassword || confirmPassword) {
    const err = checkNewPassword(newPassword, confirmPassword);
    if (err) return { ok: false, error: err };
    if (newPassword === currentPassword) return { ok: false, error: "New password must be different from the current one." };
  }

  const res = await updateAdminAccount({ currentPassword, name, email, newPassword: newPassword || undefined });
  if (!res.ok) return res;
  return { ok: true, message: newPassword ? "Account updated and password changed. Other devices were signed out." : "Account updated." };
}
