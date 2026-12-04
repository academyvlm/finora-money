"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import {
  saveAccountSettings,
  saveBusinessSettings,
  saveLoanSettings,
  saveSecuritySettings,
  type SettingsResult,
} from "@/app/admin/actions";
import type { Business, Loan } from "@/config/site";
import type { AdminProfile } from "@/lib/admin";
import { fmtIST } from "@/lib/format";
import {
  MIN_ADMIN_PASSWORD,
  SECURITY_LIMITS,
  checkNewPassword,
  validateBusiness,
  validateLoan,
  validateSecurity,
  type SecuritySettings,
} from "@/lib/settings-schema";
import { Alert, Check } from "../icons";

type Raw = Record<string, unknown>;

const SECTIONS = [
  { id: "account", label: "Account" },
  { id: "security", label: "Login security" },
  { id: "business", label: "Business details" },
  { id: "loan", label: "Loan figures" },
] as const;

export function SettingsForms({
  account,
  business,
  loan,
  security,
  updatedAt,
}: {
  account: AdminProfile;
  business: Business;
  loan: Loan;
  security: SecuritySettings;
  updatedAt: Partial<Record<"business" | "loan" | "security" | "admin_account", number>>;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="lg:sticky lg:top-10 lg:self-start">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="block rounded-lg px-3 py-2 text-[14px] font-medium whitespace-nowrap text-slate-600 hover:bg-white hover:text-ink"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-8">
        <AccountSection account={account} updatedAt={updatedAt.admin_account} />
        <SecuritySection security={security} updatedAt={updatedAt.security} />
        <BusinessSection business={business} updatedAt={updatedAt.business} />
        <LoanSection loan={loan} updatedAt={updatedAt.loan} />
      </div>
    </div>
  );
}

/* ───────── Account ───────── */

function AccountSection({ account, updatedAt }: { account: AdminProfile; updatedAt?: number }) {
  return (
    <SettingsCard
      id="account"
      title="Account"
      description="Your name and the email and password you sign in with."
      updatedAt={updatedAt}
      action={saveAccountSettings}
      validate={(raw) => {
        const next = String(raw.newPassword ?? "");
        const confirm = String(raw.confirmPassword ?? "");
        if (next || confirm) return checkNewPassword(next, confirm);
        if (!raw.currentPassword) return "Enter your current password to save changes.";
        return "";
      }}
      resetPasswords
    >
      {account.source !== "settings" && (
        <Note>
          Your login currently comes from {account.source === "env" ? <>the server&apos;s <code>ADMIN_EMAIL</code> / <code>ADMIN_PASSWORD</code> settings</> : "the development default"}.
          Saving here stores it securely in the database, and those settings are then ignored.
        </Note>
      )}
      <Grid>
        <Field label="Full name" name="name" defaultValue={account.name} autoComplete="name" required />
        <Field label="Login email" name="email" type="email" defaultValue={account.email} autoComplete="username" required />
      </Grid>

      <div className="border-t border-line pt-5">
        <p className="text-[14px] font-semibold text-ink">Change password</p>
        <p className="mt-0.5 text-[13px] text-muted">
          Optional. At least {MIN_ADMIN_PASSWORD} characters with letters and numbers. Changing it signs out every other device.
        </p>
        <Grid className="mt-4">
          <Field label="New password" name="newPassword" type="password" autoComplete="new-password" />
          <Field label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" />
        </Grid>
      </div>

      <div className="rounded-lg bg-paper p-4">
        <Field
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          hint="Required to save any change to your account."
          required
        />
      </div>
    </SettingsCard>
  );
}

/* ───────── Security ───────── */

function SecuritySection({ security, updatedAt }: { security: SecuritySettings; updatedAt?: number }) {
  const n = (k: keyof SecuritySettings, label: string, suffix: string, hint: string) => (
    <Field
      label={label}
      name={k}
      type="number"
      defaultValue={security[k]}
      min={SECURITY_LIMITS[k][0]}
      max={SECURITY_LIMITS[k][1]}
      suffix={suffix}
      hint={`${hint} (${SECURITY_LIMITS[k][0]}–${SECURITY_LIMITS[k][1]})`}
      required
    />
  );
  return (
    <SettingsCard
      id="security"
      title="Login security"
      description="How long admin sessions last and how wrong-password attempts are blocked."
      updatedAt={updatedAt}
      action={saveSecuritySettings}
      validate={(raw) => validateSecurity(raw).error ?? ""}
    >
      <Grid>
        {n("sessionHours", "Session length", "hours", "Signed out after this long, even if active")}
        {n("idleMinutes", "Idle timeout", "minutes", "Signed out after this long without activity")}
      </Grid>
      <Grid cols={3}>
        {n("maxFailsPerIp", "Lock after", "wrong tries", "From one IP address")}
        {n("lockMinutes", "Lock for", "minutes", "How long the lock lasts")}
        {n("maxFailsAccount", "Pause all logins after", "wrong tries", "From all IPs combined")}
      </Grid>
    </SettingsCard>
  );
}

/* ───────── Business ───────── */

function BusinessSection({ business, updatedAt }: { business: Business; updatedAt?: number }) {
  return (
    <SettingsCard
      id="business"
      title="Business details"
      description="Contact details shown in the header, footer, contact page, legal pages and search results."
      updatedAt={updatedAt}
      action={saveBusinessSettings}
      validate={(raw) => validateBusiness(raw).error ?? ""}
    >
      <Grid>
        <Field label="Phone number" name="phone" defaultValue={business.phone} hint="As shown on the site, e.g. +91 90000 00000" required />
        <Field label="WhatsApp number" name="whatsapp" defaultValue={business.whatsapp} hint="Digits with country code, e.g. 919000000000" inputMode="numeric" required />
        <Field label="Support email" name="email" type="email" defaultValue={business.email} required />
        <Field label="Office hours" name="hours" defaultValue={business.hours} hint="e.g. Mon – Sat: 10:00 AM – 6:00 PM" required />
      </Grid>
      <Field label="Street address" name="street" defaultValue={business.address.street} required />
      <Grid cols={3}>
        <Field label="City" name="city" defaultValue={business.address.city} required />
        <Field label="State" name="state" defaultValue={business.address.state} required />
        <Field label="PIN code" name="pin" defaultValue={business.address.pin} inputMode="numeric" maxLength={6} required />
      </Grid>
    </SettingsCard>
  );
}

/* ───────── Loan ───────── */

function LoanSection({ loan, updatedAt }: { loan: Loan; updatedAt?: number }) {
  return (
    <SettingsCard
      id="loan"
      title="Loan figures"
      description="Amounts, rates, tenure and fees shown on the website, in the EMI calculator and FAQs, and enforced on the application form."
      updatedAt={updatedAt}
      action={saveLoanSettings}
      validate={(raw) => validateLoan(raw).error ?? ""}
    >
      <Note tone="warn">
        These figures are public promises to borrowers. Make sure they match what your partner lenders actually offer. A new
        application fee applies to new payments only; earlier applications keep the fee they paid.
      </Note>
      <Grid>
        <Field label="Minimum loan amount" name="minAmount" type="number" defaultValue={loan.minAmount} prefix="₹" min={1000} step={1000} required />
        <Field label="Maximum loan amount" name="maxAmount" type="number" defaultValue={loan.maxAmount} prefix="₹" step={1000} required />
        <Field label="Lowest interest rate" name="minRate" type="number" defaultValue={loan.minRate} suffix="% p.a." step={0.01} required />
        <Field label="Highest interest rate" name="maxRate" type="number" defaultValue={loan.maxRate} suffix="% p.a." step={0.01} required />
        <Field label="Shortest tenure" name="minTenure" type="number" defaultValue={loan.minTenure} suffix="months" required />
        <Field label="Longest tenure" name="maxTenure" type="number" defaultValue={loan.maxTenure} suffix="months" required />
      </Grid>
      <div className="border-t border-line pt-5">
        <Grid>
          <Field label="Application fee — smaller loans" name="feeBelow" type="number" defaultValue={loan.feeBelow} prefix="₹" hint="Before GST. For loans below the slab amount" required />
          <Field label="Application fee — larger loans" name="feeAbove" type="number" defaultValue={loan.feeAbove} prefix="₹" hint="Before GST. For loans of the slab amount and above" required />
          <Field label="Fee slab amount" name="feeSlab" type="number" defaultValue={loan.feeSlab} prefix="₹" step={1000} hint="Loans from this amount pay the larger fee" required />
          <Field label="GST on application fee" name="feeGst" type="number" defaultValue={loan.feeGst} suffix="%" step={0.01} hint="Added on top; the whole amount is refunded on approval" required />
          <Field label="Lender processing fee (headline)" name="processingFeeRange" defaultValue={loan.processingFeeRange} hint='Short, e.g. "1% – 3%"' required />
        </Grid>
        <div className="mt-5">
          <Field label="Lender processing fee (full wording)" name="processingFee" defaultValue={loan.processingFee} hint="Shown in the FAQs" required />
        </div>
      </div>
    </SettingsCard>
  );
}

/* ───────── Building blocks ───────── */

function SettingsCard({
  id,
  title,
  description,
  updatedAt,
  action,
  validate,
  resetPasswords,
  children,
}: {
  id: string;
  title: string;
  description: string;
  updatedAt?: number;
  action: (raw: Raw) => Promise<SettingsResult>;
  validate: (raw: Raw) => string;
  resetPasswords?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget)) as Raw;
    const err = validate(raw);
    if (err) return setStatus({ ok: false, text: err });
    setStatus(null);
    startTransition(async () => {
      const res = await action(raw);
      if (!res.ok) return setStatus({ ok: false, text: res.error });
      setStatus({ ok: true, text: res.message });
      setDirty(false);
      if (resetPasswords) formRef.current?.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach((i) => (i.value = ""));
      router.refresh();
    });
  }

  return (
    <section id={id} className="scroll-mt-24 overflow-hidden rounded-xl border border-line bg-white">
      <form ref={formRef} onSubmit={onSubmit} onInput={() => setDirty(true)} noValidate>
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">{title}</h2>
            <p className="mt-0.5 text-[13.5px] text-muted">{description}</p>
          </div>
          {updatedAt ? <span className="text-[12px] text-muted">Last saved {fmtIST(updatedAt)}</span> : <span className="text-[12px] text-muted">Using defaults</span>}
        </header>

        <div className="space-y-5 px-5 py-5 sm:px-6">{children}</div>

        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper px-5 py-3.5 sm:px-6">
          {status && (
            <p role={status.ok ? "status" : "alert"} className={`mr-auto flex items-center gap-1.5 text-[13.5px] ${status.ok ? "text-green-700" : "text-red-700"}`}>
              {status.ok ? <Check className="size-4" strokeWidth={3} /> : <Alert className="size-4" />}
              {status.text}
            </p>
          )}
          <button type="submit" disabled={pending || !dirty} className="btn h-10 px-5 text-[14px]">
            {pending ? "Saving…" : "Save changes"}
          </button>
        </footer>
      </form>
    </section>
  );
}

function Grid({ children, cols = 2, className = "" }: { children: ReactNode; cols?: 2 | 3; className?: string }) {
  return <div className={`grid gap-5 ${cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"} ${className}`}>{children}</div>;
}

function Note({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <p
      className={`rounded-lg border px-4 py-3 text-[13px] leading-relaxed ${
        tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-brand-100 bg-brand-50 text-brand-900"
      }`}
    >
      {children}
    </p>
  );
}

function Field({
  label,
  name,
  hint,
  prefix,
  suffix,
  ...input
}: {
  label: string;
  name: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `set-${name}`;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute inset-y-0 left-3.5 mt-1.5 flex items-center text-[14px] text-muted">{prefix}</span>}
        <input
          id={id}
          name={name}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`field h-11 text-[14.5px] ${prefix ? "pl-8" : ""} ${suffix ? "pr-24" : ""}`}
          {...input}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3.5 mt-1.5 flex items-center text-[13px] text-muted">{suffix}</span>}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12.5px] text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
