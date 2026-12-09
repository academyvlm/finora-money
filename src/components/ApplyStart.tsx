"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PURPOSES, checkLoanAmount } from "@/lib/forms";
import { FormError } from "./fields";
import { ArrowRight, Clock, Lock, Shield, Smartphone } from "./icons";
import { useSite } from "./SiteProvider";

// Quick picks: up to 4 of these, only those within the live loan limits.
const QUICK = [1_00_000, 2_00_000, 3_00_000, 5_00_000, 10_00_000, 15_00_000, 25_00_000];
const fmt = (n: number) => n.toLocaleString("en-IN");
const TRUST = [
  { icon: Shield, t: "RBI-regulated lenders" },
  { icon: Clock, t: "Instant offer" },
  { icon: Smartphone, t: "Track status online" },
];

/** Homepage quick-start: amount + purpose, then continues on /apply (no personal data in the URL). */
export function ApplyStart() {
  const site = useSite();
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const purpose = String(new FormData(e.currentTarget).get("purpose") ?? "");
    const err = checkLoanAmount({ amount, purpose }, site);
    if (err) return setError(err);
    router.push(`/apply?amount=${amount.replace(/\D/g, "")}&purpose=${encodeURIComponent(purpose)}`);
  }

  return (
    <form
      id="apply"
      onSubmit={onSubmit}
      noValidate
      aria-labelledby="start-title"
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-[0_12px_32px_-16px_rgb(19_35_58/0.25)]"
    >
      <div className="flex items-center justify-between border-b border-line px-6 py-4 sm:px-7">
        <h2 id="start-title" className="text-[17px] font-bold">Check your eligibility</h2>
        <span className="text-[13px] text-muted">Takes 5 minutes</span>
      </div>
      <div className="flex flex-1 flex-col gap-5 px-6 pt-5 pb-6 sm:px-7">
        <div>
          <label htmlFor="start-amount" className="label">How much do you need?</label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 text-muted">₹</span>
            <input
              id="start-amount"
              inputMode="numeric"
              autoComplete="off"
              placeholder="3,00,000"
              className="field pl-8 text-[17px] font-medium tabular-nums"
              value={amount}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "").slice(0, 9);
                setAmount(d ? fmt(+d) : "");
              }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK.filter((a) => a >= site.minAmount && a <= site.maxAmount).slice(-4).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAmount(fmt(a))}
                className={`rounded-full border px-3 py-1 text-[12.5px] transition-colors ${amount === fmt(a) ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-muted hover:border-ink/25 hover:text-ink"}`}
              >
                ₹{a / 1e5} lakh
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-muted">Up to ₹{fmt(site.maxAmount)}</p>
        </div>
        <div>
          <label htmlFor="start-purpose" className="label">What is the loan for?</label>
          <select id="start-purpose" name="purpose" defaultValue="" className="field">
            <option value="" disabled>Select purpose</option>
            {PURPOSES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>

        <ul className="grid grid-cols-3 gap-2 rounded-xl bg-paper p-3 text-center text-[12px] leading-tight font-medium text-ink/80">
          {TRUST.map((t) => (
            <li key={t.t} className="flex flex-col items-center gap-1.5">
              <t.icon className="size-4 text-brand-600" />
              {t.t}
            </li>
          ))}
        </ul>

        {error && <FormError>{error}</FormError>}

        <button type="submit" className="btn mt-auto w-full">Continue <ArrowRight className="size-4" /></button>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
          <span className="flex items-center gap-1.5"><Lock className="size-3.5" /> No impact on your credit score.</span>
          <span>Already applied? <Link href="/login" className="font-semibold text-brand-600 hover:underline">Log in</Link></span>
        </div>
      </div>
    </form>
  );
}
