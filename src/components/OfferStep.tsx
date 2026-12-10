"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { inr } from "@/lib/format";
import { FOIR, OFFER_RATE, TENURES, approvedFor, planFor, type OfferInput } from "@/lib/offer";
import { Check, ScanSearch, Sparkles } from "./icons";
import { PaperConfetti, useCountUp } from "./OfferCelebration";

// Each check and how long it shows (ms): about 12 seconds in all, uneven so it feels natural.
const CHECKS: [string, number][] = [
  ["Reviewing your basic details", 1800],
  ["Checking your live photo", 2200],
  ["Reading your credit score range", 2400],
  ["Assessing income & existing EMIs", 2000],
  ["Checking your references", 1600],
  ["Calculating your loan offer", 2200],
];
const SCAN_MS = CHECKS.reduce((t, [, ms]) => t + ms, 0);

/**
 * Offer screen: a short "scanning your profile" animation (skipped when the same details were already scanned),
 * then the offered amount and EMI for each tenure. The chosen tenure is sent in the parent form's hidden `tenure` input.
 */
export function OfferStep({
  input,
  minAmount,
  maxAmount,
  firstName,
  scan,
  onScanned,
  tenure,
  onTenure,
  amount,
  onAmount,
}: {
  input: OfferInput;
  minAmount: number;
  maxAmount: number;
  firstName: string;
  scan: boolean;
  onScanned: () => void;
  tenure: string;
  onTenure: (t: string) => void;
  amount: number;
  onAmount: (a: number) => void;
}) {
  const [ticks, setTicks] = useState(scan ? 0 : CHECKS.length);
  const scanning = ticks < CHECKS.length;
  const [celebrate, setCelebrate] = useState(false);
  const approved = approvedFor(input, maxAmount);
  const eligible = approved.amount;
  const shown = useCountUp(eligible, celebrate);
  const root = useRef<HTMLDivElement>(null);

  const finished = useEffectEvent(onScanned);
  useEffect(() => {
    if (!scanning) return;
    const id = setTimeout(() => {
      setTicks((t) => t + 1);
      if (ticks + 1 === CHECKS.length) {
        finished();
        // Celebrate only a fresh scan that ends in an offer.
        if (eligible >= minAmount) setCelebrate(true);
        // Show the offer from its top, not wherever the checklist left the scroll.
        root.current?.closest(".apply-body")?.scrollTo({ top: 0, behavior: "smooth" });
        root.current?.closest("form")?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    }, CHECKS[ticks][1]);
    return () => clearTimeout(id);
  }, [ticks, scanning, eligible, minAmount]);

  if (scanning) {
    return (
      <div ref={root} aria-live="polite">
        <div className="relative mx-auto grid size-20 place-items-center">
          <span aria-hidden className="anim-ripple absolute inset-0 rounded-full bg-brand-200" />
          <span aria-hidden className="anim-ripple absolute inset-0 rounded-full bg-brand-200 [animation-delay:0.8s]" />
          <div className="relative grid size-16 place-items-center overflow-hidden rounded-2xl bg-brand-600 text-white shadow-lg">
            <ScanSearch className="size-8" />
            <span aria-hidden className="anim-scanline absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-sky-200 to-transparent" />
          </div>
        </div>
        <h3 className="mt-3 text-center text-[16px] font-bold">Scanning your profile…</h3>
        <p className="text-center text-[12.5px] text-muted">Please don&apos;t close this page. This takes about 10–15 seconds.</p>
        <div className="mx-auto mt-3 h-1.5 max-w-sm overflow-hidden rounded-full bg-line">
          <div className="anim-fill h-full rounded-full bg-brand-600" style={{ ["--dur" as string]: `${SCAN_MS}ms` }} />
        </div>
        <ul className="mx-auto mt-4 grid max-w-md gap-x-4 gap-y-2 sm:grid-cols-2">
          {CHECKS.map(([c], i) => (
            <li key={c} className={`flex items-center gap-2 text-[13px] transition-colors ${i < ticks ? "text-ink" : i === ticks ? "font-medium text-brand-700" : "text-muted/60"}`}>
              {i < ticks ? (
                <span className="anim-pop grid size-5 shrink-0 place-items-center rounded-full bg-ok text-white"><Check className="size-3" strokeWidth={3.5} /></span>
              ) : i === ticks ? (
                <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
              ) : (
                <span className="size-5 shrink-0 rounded-full border-2 border-line" />
              )}
              {c}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (eligible < minAmount) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-[14px] text-amber-900">
        <p className="font-bold">We couldn&apos;t make an offer right now</p>
        <p className="mt-1.5">
          Your existing EMIs take up most of your monthly income, so lenders can&apos;t add another EMI. Go back and check your income and
          existing EMIs, or talk to your advisor.
        </p>
      </div>
    );
  }

  const t = Number(tenure);
  const limit = eligible;
  const plan = planFor(amount, t);
  const pct = limit > minAmount ? ((amount - minAmount) / (limit - minAmount)) * 100 : 100;
  const step = limit - minAmount > 5_00_000 ? 5000 : 1000;

  return (
    <div ref={root} className="space-y-4">
      {celebrate && <PaperConfetti />}
      {/* Approved limit */}
      <div className={`${celebrate ? "anim-pop" : "anim-fade-up"} relative overflow-hidden rounded-xl bg-gradient-to-br from-brand-900 to-brand-600 px-5 py-4 text-white`}>
        {celebrate && <span aria-hidden className="anim-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent" />}
        <Sparkles aria-hidden className="absolute -top-3 -right-3 size-24 text-white/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-brand-100">Congratulations{firstName ? `, ${firstName}` : ""}! Your approved loan amount</p>
            <p className="mt-0.5 font-heading text-[30px] leading-none font-bold tabular-nums" aria-label={inr(eligible)}>{inr(shown)}</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold ring-1 ring-white/25">Fixed {OFFER_RATE}% p.a.</span>
        </div>
        <p className="relative mt-2 text-[12px] text-brand-100">
          You asked for {inr(input.amount)}.{" "}
          {approved.limitedBy === "score"
            ? `With your CIBIL score (${input.cibil}), lenders approve ${approved.scorePct}% of the amount.`
            : "Based on your income and existing EMIs, this is the most you can comfortably repay."}
        </p>
      </div>

      {/* Amount */}
      <div className="anim-fade-up [animation-delay:80ms]">
        <div className="flex items-end justify-between gap-3">
          <label htmlFor="offer-amount" className="label">How much do you want to take?</label>
          <span className="font-heading text-[22px] leading-none font-bold text-brand-700 tabular-nums">{inr(amount)}</span>
        </div>
        <input
          id="offer-amount"
          type="range"
          min={minAmount}
          max={limit}
          step={step}
          value={amount}
          disabled={limit <= minAmount}
          onChange={(e) => onAmount(+e.target.value)}
          className="mt-3"
          style={{ background: `linear-gradient(to right, var(--color-brand-600) ${pct}%, var(--color-line) ${pct}%)` }}
        />
        <div className="mt-1.5 flex justify-between text-[11.5px] text-muted tabular-nums">
          <span>{inr(minAmount)}</span>
          <span>Approved {inr(limit)}</span>
        </div>
      </div>

      {/* Tenure */}
      <fieldset className="anim-fade-up [animation-delay:140ms]">
        <legend className="label">Choose tenure <span className="font-normal text-muted">(same amount, different EMI)</span></legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {TENURES.map((months) => {
            const on = months === t;
            const p = planFor(amount, months);
            return (
              <label key={months} className="cursor-pointer">
                <input type="radio" name="tenurePick" value={months} checked={on} onChange={() => onTenure(String(months))} className="peer sr-only" />
                <span
                  className={`relative block rounded-xl border px-2 py-2.5 text-center transition-all peer-focus-visible:ring-3 peer-focus-visible:ring-brand-600/20 ${
                    on ? "border-brand-600 bg-brand-50 shadow-[inset_0_0_0_1px_var(--color-brand-600)]" : "border-line hover:border-ink/25"
                  }`}
                >
                  {months === 24 && (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-ok px-1.5 py-px text-[9.5px] font-bold tracking-wide text-white uppercase">Popular</span>
                  )}
                  <span className={`block text-[13.5px] font-bold ${on ? "text-brand-700" : "text-ink"}`}>{months} months</span>
                  <span className="block text-[12px] text-muted tabular-nums">{inr(p.emi)}/mo</span>
                  {/* More than half the monthly income: allowed, but flagged */}
                  {p.emi > input.income * FOIR && <span className="mt-0.5 block text-[10.5px] font-semibold text-amber-700">High EMI</span>}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Breakdown */}
      <dl className="anim-fade-up grid grid-cols-2 overflow-hidden rounded-xl border border-line text-center [animation-delay:200ms] sm:grid-cols-4">
        {[
          { k: "Monthly EMI", v: inr(plan.emi), hi: true },
          { k: "Interest rate", v: `${OFFER_RATE}% p.a.` },
          { k: "Total interest", v: inr(plan.totalInterest) },
          { k: "Total payable", v: inr(plan.totalPayable) },
        ].map((i) => (
          <div key={i.k} className={`border-line px-2 py-2.5 not-last:border-r max-sm:nth-2:border-r-0 max-sm:nth-[-n+2]:border-b ${i.hi ? "bg-brand-50" : ""}`}>
            <dt className="text-[11.5px] text-muted">{i.k}</dt>
            <dd className={`mt-0.5 font-heading font-bold tabular-nums ${i.hi ? "text-[17px] text-brand-700" : "text-[14.5px]"}`}>{i.v}</dd>
          </div>
        ))}
      </dl>

      <p className="text-[11.5px] leading-relaxed text-muted">
        {t} EMIs of {inr(plan.emi)} at a fixed {OFFER_RATE}% p.a. (reducing balance). Indicative offer; the lender confirms the final terms after KYC.
      </p>
    </div>
  );
}
