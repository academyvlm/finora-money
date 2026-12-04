"use client";

import Link from "next/link";
import { useState } from "react";
import { emi, inr, inrShort } from "@/lib/format";
import { ArrowRight } from "./icons";
import { useSite } from "./SiteProvider";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function Control(props: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  prefix?: string;
  suffix?: string;
  format: (n: number) => string;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const pct = ((props.value - props.min) / (props.max - props.min)) * 100;
  const commit = () => {
    if (draft === null) return;
    const n = Number(draft.replace(/[^\d.]/g, ""));
    if (!Number.isNaN(n) && draft.trim()) props.onChange(clamp(n, props.min, props.max));
    setDraft(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={props.id} className="text-[14.5px] font-medium">{props.label}</label>
        <div className="flex h-10 w-44 items-center rounded-(--radius-ui) border border-line bg-white px-3 focus-within:border-brand-600 focus-within:ring-3 focus-within:ring-brand-600/12">
          {props.prefix && <span className="text-muted">{props.prefix}</span>}
          <input
            id={props.id}
            inputMode="decimal"
            className="w-full min-w-0 bg-transparent px-1 text-right font-semibold tabular-nums outline-none"
            value={draft ?? props.format(props.value)}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
          />
          {props.suffix && <span className="text-[13px] whitespace-nowrap text-muted">{props.suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        aria-label={props.label}
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(+e.target.value)}
        className="mt-4"
        style={{ background: `linear-gradient(to right, var(--color-brand-600) ${pct}%, var(--color-line) ${pct}%)` }}
      />
    </div>
  );
}

export function EmiCalculator() {
  const site = useSite();
  const [amount, setAmount] = useState(3_00_000);
  const [rate, setRate] = useState(14);
  const [tenure, setTenure] = useState(24);

  const monthly = emi(amount, rate, tenure);
  const total = monthly * tenure;
  const interest = total - amount;
  const principalPct = (amount / total) * 100;

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-9 p-6 sm:p-9">
        <Control id="emi-amount" label="Loan amount" value={amount} min={site.minAmount} max={site.maxAmount} step={10_000}
          prefix="₹" format={(n) => n.toLocaleString("en-IN")} onChange={setAmount} />
        <Control id="emi-rate" label="Interest rate" value={rate} min={site.minRate} max={site.maxRate} step={0.25}
          suffix="% p.a." format={String} onChange={setRate} />
        <Control id="emi-tenure" label="Tenure" value={tenure} min={site.minTenure} max={site.maxTenure} step={1}
          suffix="months" format={String} onChange={(v) => setTenure(Math.round(v))} />
        <p className="text-[13px] text-muted">
          Up to {inrShort(site.maxAmount).replace(" L", " Lakh")} · {site.minRate}%–{site.maxRate}% p.a. · {site.minTenure}–{site.maxTenure} months
        </p>
      </div>

      <div className="flex flex-col bg-brand-950 p-6 text-white sm:p-9" aria-live="polite">
        <p className="text-[13px] tracking-[0.08em] text-brand-100/80 uppercase">Monthly EMI</p>
        <output htmlFor="emi-amount emi-rate emi-tenure" className="mt-2 font-heading text-[46px] leading-none font-bold tabular-nums">{inr(monthly)}</output>

        <div className="mt-8 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img"
          aria-label={`Principal ${Math.round(principalPct)}%, interest ${Math.round(100 - principalPct)}%`}>
          <div className="rounded-full bg-white transition-[width] duration-300" style={{ width: `${principalPct}%` }} />
          <div className="flex-1 rounded-full bg-amber-400" />
        </div>
        <dl className="mt-5 space-y-3 text-[14.5px]">
          <div className="flex justify-between"><dt className="flex items-center gap-2 text-brand-100/80"><i className="size-2 rounded-full bg-white" />Principal</dt><dd className="tabular-nums">{inr(amount)}</dd></div>
          <div className="flex justify-between"><dt className="flex items-center gap-2 text-brand-100/80"><i className="size-2 rounded-full bg-amber-400" />Total interest</dt><dd className="tabular-nums">{inr(interest)}</dd></div>
          <div className="flex justify-between border-t border-white/15 pt-3 font-semibold"><dt>Total payable</dt><dd className="tabular-nums">{inr(total)}</dd></div>
        </dl>

        <Link href="/apply" className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-(--radius-ui) bg-white px-6 text-[15px] font-semibold text-brand-700 transition-colors hover:bg-brand-50 lg:mt-auto">
          Check my eligibility <ArrowRight className="size-4" />
        </Link>
        <p className="mt-3 text-[12px] text-brand-100/60">Indicative. Your final rate is set by the lender after credit assessment.</p>
      </div>
    </div>
  );
}
