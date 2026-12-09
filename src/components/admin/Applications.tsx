"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminUpdateApplication } from "@/app/actions";
import { fmtIST, inr } from "@/lib/format";
import { rupees } from "@/lib/fee";
import type { AdminAppRow, AppStatus } from "@/lib/store";
import { Check } from "../icons";

const STATUS_OPTIONS: { value: AppStatus; label: string }[] = [
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under review" },
  { value: "lender_matched", label: "Lender matched" },
  { value: "sanctioned", label: "Loan approved (Sanctioned)" },
  { value: "disbursed", label: "Disbursed" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending review" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
] as const;

// SQLite "YYYY-MM-DD HH:MM:SS" (UTC) → "3 Dec, 7:34 PM" IST
const fmtDate = (s: string) => fmtIST(s.replace(" ", "T") + "Z");

export function Applications({ apps, initialQuery = "" }: { apps: AdminAppRow[]; initialQuery?: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [query, setQuery] = useState(initialQuery);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const q = query.trim().toLowerCase();
  const filtered = apps.filter((a) => {
    if (filter === "pending" && !["submitted", "under_review", "lender_matched"].includes(a.status)) return false;
    if (filter === "approved" && !["sanctioned", "disbursed"].includes(a.status)) return false;
    if (filter === "rejected" && !["rejected", "withdrawn"].includes(a.status)) return false;
    if (!q) return true;
    return (
      a.ref.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.phone.includes(q) ||
      a.pan.toLowerCase().includes(q)
    );
  });

  const collected = Math.round(apps.reduce((s, a) => s + a.feeAmount, 0) * 100) / 100;
  const refunded = Math.round(apps.filter((a) => a.paymentStatus === "refunded").reduce((s, a) => s + a.feeAmount, 0) * 100) / 100;
  const pendingCount = apps.filter((a) => ["submitted", "under_review", "lender_matched"].includes(a.status)).length;
  const approvedCount = apps.filter((a) => ["sanctioned", "disbursed"].includes(a.status)).length;

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { k: "Total applications", v: String(apps.length) },
          { k: "Pending review", v: String(pendingCount) },
          { k: "Approved / Disbursed", v: String(approvedCount) },
          { k: "Fees collected / Refunded", v: `${rupees(collected)} / ${rupees(refunded)}` },
        ].map((m) => (
          <div key={m.k} className="rounded-xl border border-line bg-white p-5">
            <dt className="text-[13px] text-muted">{m.k}</dt>
            <dd className="mt-1 font-heading text-[22px] font-bold tabular-nums">{m.v}</dd>
          </div>
        ))}
      </dl>

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-[14px] ${
            notice.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Filter & search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                filter === f.key ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-muted hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search ref, name, mobile or PAN…"
          className="field h-10 w-full sm:w-72"
        />
      </div>

      {/* Applications list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center text-[15px] text-muted">
          No applications match your filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((a) => (
            <AdminAppCard key={a.ref} app={a} onNotice={setNotice} />
          ))}
        </div>
      )}
    </div>
  );
}

function AdminAppCard({
  app,
  onNotice,
}: {
  app: AdminAppRow;
  onNotice: (n: { ok: boolean; text: string }) => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<AppStatus>(app.status);
  const [pending, startTransition] = useTransition();

  function runUpdate(nextStatus: AppStatus, issueRefund: boolean) {
    startTransition(async () => {
      const res = await adminUpdateApplication(app.ref, nextStatus, issueRefund);
      if (res.ok) {
        setStatus(nextStatus);
        onNotice({
          ok: true,
          text: issueRefund
            ? `Application ${app.ref} approved and ${rupees(app.feeAmount)} refunded${res.refundId ? ` (${res.refundId})` : ""}.`
            : `Application ${app.ref} updated to "${STATUS_OPTIONS.find((o) => o.value === nextStatus)?.label}".`,
        });
        router.refresh();
      } else {
        onNotice({ ok: false, text: res.error });
      }
    });
  }

  const canRefund = app.feeAmount > 0 && app.paymentStatus !== "refunded";
  const alreadyApproved = app.status === "sanctioned" || app.status === "disbursed";

  return (
    <article className="rounded-xl border border-line bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[13px] font-bold text-brand-700">{app.ref}</span>
            <span className="text-[13px] text-muted">· {fmtDate(app.created_at)}</span>
            {app.feeAmount > 0 ? (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                  app.paymentStatus === "refunded"
                    ? "bg-green-100 text-green-800"
                    : app.paymentStatus === "forfeited"
                      ? "bg-slate-100 text-slate-600"
                      : "bg-amber-100 text-amber-900"
                }`}
              >
                {app.paymentStatus === "refunded"
                  ? `${rupees(app.feeAmount)} Refunded`
                  : app.paymentStatus === "forfeited"
                    ? `${rupees(app.feeAmount)} Not refunded`
                    : `${rupees(app.feeAmount)} Paid`}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[12px] text-slate-600">Legacy (₹0 fee)</span>
            )}
          </div>
          <h2 className="mt-1.5 text-[18px] font-bold">
            {app.name} <span className="font-normal text-muted">· {inr(app.amount)} ({app.purpose})</span>
          </h2>
          {app.tenure && app.emi ? (
            <p className="mt-0.5 text-[13.5px] font-medium text-brand-700">
              Offer accepted: EMI {inr(app.emi)} × {app.tenure} months at {app.rate}% · requested {inr(app.requested ?? app.amount)}
            </p>
          ) : null}
          <p className="mt-1 text-[13.5px] text-muted">
            +91 {app.phone} · PAN {app.pan} · {app.email}
          </p>
          <p className="mt-0.5 text-[13.5px] text-muted">
            {app.employment} at {app.employer} · Income {inr(app.income)}/mo{app.city ? ` · ${app.city} (${app.pincode})` : ""}
          </p>
          {(app.paymentId || app.refundId) && (
            <p className="mt-1.5 font-mono text-[12px] text-muted">
              {app.paymentId && <>Pay: {app.paymentId}</>}
              {app.refundId && <> · Refund: {app.refundId}</>}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={`Status for ${app.ref}`}
            value={status}
            disabled={pending}
            onChange={(e) => setStatus(e.target.value as AppStatus)}
            className="field h-10 w-auto text-[13.5px]"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={pending || status === app.status}
            onClick={() => runUpdate(status, false)}
            className="btn-outline h-10 px-4 text-[13.5px] disabled:opacity-45"
          >
            Save status
          </button>

          {canRefund && (
            <button
              type="button"
              disabled={pending}
              onClick={() => runUpdate(alreadyApproved ? app.status : "sanctioned", true)}
              className="btn h-10 px-4 text-[13.5px]"
            >
              <Check className="size-4" strokeWidth={3} />
              {alreadyApproved ? `Refund ${rupees(app.feeAmount)}` : `Approve & Refund ${rupees(app.feeAmount)}`}
            </button>
          )}

          {app.status !== "rejected" && app.paymentStatus !== "refunded" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => runUpdate("rejected", false)}
              className="inline-flex h-10 items-center rounded-(--radius-ui) border border-red-200 bg-red-50 px-3.5 text-[13.5px] font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50"
            >
              Reject
            </button>
          )}
        </div>
      </div>
      <AppDetails app={app} />
    </article>
  );
}

const DOC_LABEL: Record<string, string> = { selfie: "Live photo", pan: "PAN card", aadhaar: "Aadhaar", passbook: "Bank passbook" };

/** Everything the applicant filled in, plus their live photo and KYC uploads. */
function AppDetails({ app }: { app: AdminAppRow }) {
  const d = app.data;
  const selfie = app.docs.find((x) => x.kind === "selfie");
  const rows: [string, [string, string | number | undefined][]][] = [
    ["Basic", [
      ["DOB", d.dob], ["Gender", d.gender], ["Marital", d.marital], ["Address", d.address], ["Residence", d.residence],
    ]],
    ["Work & credit", [
      ["Experience", d.experience], ["Salary mode", d.salaryMode], ["CIBIL", d.cibil],
      ["Existing EMIs", d.existingEmi != null ? inr(d.existingEmi) : undefined],
    ]],
    ["Bank", [["Holder", d.accHolder], ["Account", d.accNumber], ["IFSC", d.ifsc], ["Bank", d.bankName]]],
  ];
  if (!d.references && !app.docs.length) return null;
  return (
    <details className="group mt-4">
      <summary className="cursor-pointer text-[13.5px] font-semibold text-brand-600 select-none hover:underline">
        Full details, references &amp; documents ({app.docs.length} file{app.docs.length === 1 ? "" : "s"})
      </summary>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_160px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map(([title, items]) => (
            <dl key={title} className="rounded-lg bg-paper p-3 text-[13px]">
              <p className="mb-1.5 font-bold">{title}</p>
              {items.filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{k}</dt><dd className="break-words">{v}</dd></div>
              ))}
            </dl>
          ))}
          {d.references && (
            <dl className="rounded-lg bg-paper p-3 text-[13px]">
              <p className="mb-1.5 font-bold">References</p>
              {d.references.map((r) => (
                <div key={r.phone} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{r.relation}</dt><dd>{r.name} · +91 {r.phone}</dd></div>
              ))}
            </dl>
          )}
          <div className="rounded-lg bg-paper p-3 text-[13px] sm:col-span-2">
            <p className="mb-1.5 font-bold">Documents</p>
            {app.docs.filter((x) => x.kind !== "selfie").length === 0 && <p className="text-muted">No KYC documents uploaded yet.</p>}
            <ul className="flex flex-wrap gap-2">
              {app.docs.filter((x) => x.kind !== "selfie").map((x) => (
                <li key={x.id}>
                  <a href={`/admin/documents/${x.id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 font-medium hover:border-brand-600">
                    <Check className="size-3.5 text-ok" strokeWidth={3} /> {DOC_LABEL[x.kind] ?? x.kind}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {selfie && (
          <a href={`/admin/documents/${selfie.id}`} target="_blank" rel="noopener" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- private, admin-only file */}
            <img src={`/admin/documents/${selfie.id}`} alt={`Live photo of ${app.name}`} className="aspect-square w-full rounded-lg object-cover ring-1 ring-line" />
            <span className="mt-1 block text-center text-[12px] text-muted">Live photo</span>
          </a>
        )}
      </div>
    </details>
  );
}
