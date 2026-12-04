"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtIST, inr, waHref } from "@/lib/format";
import { rupees } from "@/lib/fee";
import type { CustomerJourney, JourneyStage } from "@/lib/store";
import { Phone, WhatsApp } from "../icons";

const STAGE: Record<JourneyStage, { label: string; cls: string; step: number }> = {
  otp_sent: { label: "OTP sent", cls: "bg-slate-100 text-slate-700", step: 0 },
  verified: { label: "Mobile verified", cls: "bg-sky-100 text-sky-800", step: 1 },
  in_progress: { label: "Filling form", cls: "bg-cyan-100 text-cyan-900", step: 1 },
  payment_pending: { label: "Payment pending", cls: "bg-amber-100 text-amber-900", step: 1 },
  submitted: { label: "Applied", cls: "bg-blue-100 text-blue-800", step: 2 },
  under_review: { label: "Under review", cls: "bg-indigo-100 text-indigo-800", step: 3 },
  lender_matched: { label: "Lender matched", cls: "bg-violet-100 text-violet-800", step: 3 },
  sanctioned: { label: "Approved", cls: "bg-green-100 text-green-800", step: 4 },
  disbursed: { label: "Disbursed", cls: "bg-emerald-600 text-white", step: 5 },
  rejected: { label: "Rejected", cls: "bg-red-100 text-red-800", step: -1 },
  withdrawn: { label: "Withdrawn", cls: "bg-slate-200 text-slate-700", step: -1 },
};

const STEPS = ["OTP sent", "Verified", "Applied & paid", "In review", "Approved", "Disbursed"];

const GROUPS: { key: string; label: string; stages: JourneyStage[] | null }[] = [
  { key: "all", label: "All", stages: null },
  { key: "otp", label: "OTP sent, not verified", stages: ["otp_sent"] },
  { key: "verified", label: "Verified, not applied", stages: ["verified", "in_progress"] },
  { key: "payment", label: "Payment pending", stages: ["payment_pending"] },
  { key: "review", label: "Applied / in review", stages: ["submitted", "under_review", "lender_matched"] },
  { key: "approved", label: "Approved", stages: ["sanctioned"] },
  { key: "disbursed", label: "Disbursed", stages: ["disbursed"] },
  { key: "closed", label: "Rejected / withdrawn", stages: ["rejected", "withdrawn"] },
];

export function CustomerTracker({ customers }: { customers: CustomerJourney[] }) {
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const stagesOf = (k: string) => GROUPS.find((g) => g.key === k)?.stages ?? null;
  const count = (k: string) => {
    const st = stagesOf(k);
    return st ? customers.filter((c) => st.includes(c.stage)).length : customers.length;
  };

  const active = stagesOf(group);
  const list = customers.filter((c) => {
    if (active && !active.includes(c.stage)) return false;
    if (!q) return true;
    const d = c.details ?? {};
    return [c.phone, c.name, d.pan, d.city, d.email, c.appRef].some((v) => v?.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-5">
      {/* Stage counts, doubling as filters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setGroup(g.key)}
            aria-pressed={group === g.key}
            className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
              group === g.key ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line bg-white hover:border-brand-300"
            }`}
          >
            <span className="block text-[12.5px] font-medium text-muted">{g.label}</span>
            <span className="mt-1 block font-heading text-[22px] font-bold tabular-nums">{count(g.key)}</span>
          </button>
        ))}
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, mobile, PAN, email, city or ref…"
        className="field h-10 w-full sm:max-w-sm"
      />

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center text-[15px] text-muted">
          No customers match your filter.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="hidden grid-cols-[1.4fr_1fr_1fr_0.8fr_0.9fr] gap-4 border-b border-line bg-paper px-5 py-2.5 text-[12px] font-semibold tracking-wide text-muted uppercase md:grid">
            <span>Customer</span>
            <span>Stage</span>
            <span>Loan</span>
            <span>City</span>
            <span>Last activity</span>
          </div>
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <CustomerRow
                key={c.phone}
                c={c}
                open={open === c.phone}
                onToggle={() => setOpen(open === c.phone ? null : c.phone)}
              />
            ))}
          </ul>
        </div>
      )}
      <p className="text-[12.5px] text-muted">
        Numbers that request an OTP but never verify are kept for 24 hours only. Form details are saved after each step,
        so you can see what a customer filled in even if they stopped before paying.
      </p>
    </div>
  );
}

function CustomerRow({ c, open, onToggle }: { c: CustomerJourney; open: boolean; onToggle: () => void }) {
  const s = STAGE[c.stage];
  const d = c.details ?? {};

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3.5 text-left hover:bg-paper md:grid-cols-[1.4fr_1fr_1fr_0.8fr_0.9fr]"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{c.name || <span className="text-muted italic">No name yet</span>}</span>
          <span className="block text-[13px] text-muted tabular-nums">+91 {c.phone}</span>
        </span>
        <span>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap ${s.cls}`}>{s.label}</span>
        </span>
        <span className="text-[14px] tabular-nums">
          {d.amount ? inr(d.amount) : <span className="text-muted">—</span>}
          {d.purpose && <span className="block text-[12.5px] text-muted">{d.purpose}</span>}
        </span>
        <span className="text-[14px]">{d.city || <span className="text-muted">—</span>}</span>
        <span className="text-[13px] text-muted">{fmtIST(c.lastActivity)}</span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-line bg-paper px-5 py-5">
          <Progress stage={c.stage} />

          <dl className="grid gap-x-6 gap-y-3 text-[13.5px] sm:grid-cols-2 lg:grid-cols-4">
            <Item k="Mobile" v={`+91 ${c.phone}`} />
            <Item k="Email" v={d.email} />
            <Item k="Date of birth" v={d.dob} />
            <Item k="PAN" v={d.pan} />
            <Item k="Employment" v={d.employment} />
            <Item k="Employer / business" v={d.employer} />
            <Item k="Monthly income" v={d.income ? inr(d.income) : undefined} />
            <Item k="City / PIN" v={d.city ? `${d.city}${d.pincode ? ` (${d.pincode})` : ""}` : undefined} />
            <Item k="Loan amount" v={d.amount ? inr(d.amount) : undefined} />
            <Item k="Purpose" v={d.purpose} />
            <Item k="First seen" v={fmtIST(c.firstSeen)} />
            <Item k="Last activity" v={fmtIST(c.lastActivity)} />
            {c.appRef && (
              <>
                <Item k="Application ref" v={`${c.appRef}${c.appCount > 1 ? ` (+${c.appCount - 1} earlier)` : ""}`} />
                <Item
                  k="Application fee"
                  v={
                    c.feeAmount
                      ? `${rupees(c.feeAmount)} ${c.paymentStatus === "refunded" ? "refunded" : c.paymentStatus === "forfeited" ? "not refunded" : "paid"}`
                      : "—"
                  }
                />
                <Item k="Payment ID" v={c.paymentId ?? undefined} mono />
                <Item k="Refund ID" v={c.refundId ?? undefined} mono />
              </>
            )}
          </dl>

          <div className="flex flex-wrap gap-2">
            <a href={`tel:+91${c.phone}`} className="btn-outline h-9 px-3.5 text-[13.5px]">
              <Phone className="size-4" /> Call
            </a>
            <a
              href={waHref(`91${c.phone}`, `Hi${c.name ? ` ${c.name}` : ""}, this is Finora Money regarding your personal loan.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline h-9 px-3.5 text-[13.5px]"
            >
              <WhatsApp className="size-4" /> WhatsApp
            </a>
            {c.appRef && (
              <Link href={`/admin/applications?q=${encodeURIComponent(c.appRef)}`} className="btn h-9 px-3.5 text-[13.5px]">
                Update status / refund
              </Link>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function Item({ k, v, mono }: { k: string; v?: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{k}</dt>
      <dd className={`truncate font-medium ${mono ? "font-mono text-[12.5px]" : ""}`}>{v || <span className="font-normal text-muted">—</span>}</dd>
    </div>
  );
}

function Progress({ stage }: { stage: JourneyStage }) {
  const s = STAGE[stage];
  if (s.step < 0) {
    return <p className={`inline-block rounded-lg px-3 py-1.5 text-[13px] font-semibold ${s.cls}`}>Application {s.label.toLowerCase()}</p>;
  }
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[12.5px]">
      {STEPS.map((label, i) => {
        const done = i <= s.step;
        const current = i === s.step;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${
                done ? "bg-green-600 text-white" : "bg-slate-200 text-slate-500"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={current ? "font-semibold text-ink" : done ? "text-ink" : "text-muted"}>
              {current && stage === "payment_pending"
                ? "Verified · payment pending"
                : current && stage === "in_progress"
                  ? "Verified · filling form"
                  : label}
            </span>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-line" />}
          </li>
        );
      })}
    </ol>
  );
}
