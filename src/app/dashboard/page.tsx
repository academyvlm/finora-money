import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions";
import { Alert, ArrowRight, Calculator, Check, FileText, Headset, LogOut, Phone, Shield, WhatsApp } from "@/components/icons";
import { SITE } from "@/config/site";
import { inr, telHref, waHref } from "@/lib/format";
import { requireCustomer } from "@/lib/session";
import { APPLY_STEPS as FORM_STEPS, DOC_KINDS, resumeStep } from "@/lib/forms";
import { DocumentUploads } from "@/components/DocumentUploads";
import { STATUS_FLOW, applicationsFor, documentsFor, getDraft, isApprovedStatus, type AppRow } from "@/lib/store";
import { getSite } from "@/lib/settings";
import { rupees } from "@/lib/fee";

export const metadata: Metadata = {
  title: "My Applications",
  robots: { index: false, follow: false },
};

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <section className="min-h-[60vh] bg-paper">
      <div className="wrap py-10 sm:py-14">
        <Suspense fallback={<Skeleton />}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

function Skeleton() {
  return (
    <div aria-busy className="animate-pulse space-y-4">
      <div className="h-9 w-64 rounded-lg bg-line" />
      <div className="h-5 w-48 rounded bg-line" />
      <div className="mt-8 h-64 rounded-2xl bg-white" />
    </div>
  );
}

const fmtDate = (s: string) =>
  new Date(s.replace(" ", "T") + "Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const mask = (p: string) => `+91 ${p.slice(0, 2)}••••• ${p.slice(7)}`;

const initials = (name: string | null) =>
  (name ?? "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "FM";

const QUICK_LINKS = [
  { href: "/emi-calculator", label: "EMI calculator", icon: Calculator },
  { href: "/#faq", label: "FAQs", icon: FileText },
  { href: "/raise-complaint", label: "Raise a complaint", icon: Alert },
];

// What a verified customer has done so far, for the "continue your application" card.
const APPLY_STEPS = ["Mobile verified", ...FORM_STEPS];

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const site = await getSite();
  const customer = await requireCustomer();
  const apps = applicationsFor(customer.phone);
  const fresh = (await searchParams).new;
  const freshApp = typeof fresh === "string" ? apps.find((a) => a.ref === fresh) : undefined;
  const first = customer.name?.split(" ")[0];
  const latest = apps[0];
  // Steps finished so far (mobile + saved form steps), for customers who have not submitted yet.
  const docs = documentsFor(customer.phone);
  const hasSelfie = docs.some((d) => d.kind === "selfie");
  const kycDocs = docs.filter((d) => d.kind !== "selfie");
  const kycMissing = DOC_KINDS.length - kycDocs.length;
  const draft = apps.length ? null : getDraft(customer.phone);
  const done = draft
    ? resumeStep({ ...draft, name: draft.name ?? customer.name ?? "", accNumber2: draft.accNumber, selfie: hasSelfie ? "1" : "" }, site) + 1
    : 1;
  const payOnly = done === APPLY_STEPS.length - 1;
  const active = apps.find((a) => a.status !== "rejected" && a.status !== "withdrawn" && a.status !== "disbursed");

  return (
    <>
      {/* Welcome */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 text-white sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-500/25 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/15 font-heading text-[20px] font-bold ring-1 ring-white/25">
              {initials(customer.name)}
            </span>
            <div>
              <p className="text-[12.5px] font-semibold tracking-wider text-brand-100 uppercase">My {SITE.brand}</p>
              <h1 className="font-heading text-[26px] leading-tight font-bold sm:text-[32px]">{first ? `Hello, ${first}` : "Welcome back"}</h1>
              <p className="mt-0.5 flex items-center gap-1.5 text-[14px] text-brand-100">
                {mask(customer.phone)}
                <span className="inline-flex items-center gap-1 rounded-full bg-green-400/15 px-2 py-0.5 text-[11.5px] font-semibold text-green-200">
                  <Check className="size-3" strokeWidth={3} /> Verified
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {!active && (
              <Link href="/apply" className="inline-flex h-11 items-center gap-2 rounded-(--radius-ui) bg-white px-5 text-[14.5px] font-semibold text-brand-700 transition-colors hover:bg-brand-50">
                {apps.length ? "New application" : payOnly ? "Complete payment" : "Continue application"} <ArrowRight className="size-4" />
              </Link>
            )}
            <form action={logout}>
              <button className="inline-flex h-11 items-center gap-2 rounded-(--radius-ui) border border-white/30 px-4 text-[14.5px] font-semibold text-white transition-colors hover:bg-white/10">
                <LogOut className="size-4" /> Log out
              </button>
            </form>
          </div>
        </div>

        {latest && (
          <dl className="relative mt-6 grid grid-cols-3 divide-x divide-white/15 rounded-xl bg-white/10 text-center ring-1 ring-white/15">
            {[
              { k: "Applications", v: String(apps.length) },
              { k: "Latest loan", v: inr(latest.amount) },
              { k: "Status", v: statusLabel(latest) },
            ].map((i) => (
              <div key={i.k} className="px-2 py-3.5">
                <dt className="text-[12px] text-brand-100">{i.k}</dt>
                <dd className="mt-0.5 truncate font-heading text-[15px] font-bold sm:text-[18px]">{i.v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      {freshApp && (
        <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-5 text-[14.5px] text-green-900">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ok text-white"><Check className="size-4" strokeWidth={3} /></span>
          <p>
            <b>Application {freshApp.ref} submitted &amp; {rupees(freshApp.feeAmount)} processing fee paid.</b> An advisor will call you
            within working hours ({site.hours}). Your fee will be refunded automatically once your loan is approved.
          </p>
        </div>
      )}

      {apps.length > 0 && kycMissing > 0 && active && (
        <a href="#documents" className="mt-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[14px] text-amber-900 hover:bg-amber-100/70">
          <FileText className="size-5 shrink-0" />
          <span><b>{kycMissing} document{kycMissing > 1 ? "s" : ""} pending.</b> Upload your PAN, Aadhaar and bank passbook to speed up approval.</span>
          <ArrowRight className="ml-auto size-4 shrink-0" />
        </a>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <h2 className="text-[19px] font-bold">{apps.length ? "My applications" : "Your application"}</h2>
          {apps.length === 0 ? (
            <div className="overflow-hidden rounded-2xl border border-line bg-white">
              <div className="border-b border-line p-6 sm:p-7">
                <p className="text-[13px] font-semibold text-brand-600">{done} of {APPLY_STEPS.length} steps done</p>
                <h3 className="mt-1 text-[20px] font-bold">{payOnly ? "Only the payment is left" : "Finish your loan application"}</h3>
                <p className="mt-1.5 max-w-lg text-[14.5px] text-muted">
                  {payOnly
                    ? "Your details are saved. Pay the processing fee to submit your application, and an advisor will call you."
                    : done > 1
                      ? "Your answers so far are saved. Continue from where you stopped; an advisor calls you once it is submitted."
                      : "Your mobile number is verified. Add your details, take a live photo and see your instant loan offer. It takes about 5 minutes."}
                </p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${(done / APPLY_STEPS.length) * 100}%` }} />
                </div>
              </div>
              <ol className="grid gap-3 p-6 sm:grid-cols-4 sm:gap-x-2 sm:gap-y-4 sm:p-7">
                {APPLY_STEPS.map((t, i) => (
                  <li key={t} className="flex items-center gap-2.5 sm:flex-col sm:items-start">
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
                        i < done ? "bg-ok text-white" : i === done ? "bg-white text-brand-700 ring-2 ring-brand-600" : "bg-paper text-muted ring-1 ring-line"
                      }`}
                    >
                      {i < done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={`text-[13.5px] ${i < done ? "text-ink" : i === done ? "font-semibold text-ink" : "text-muted"}`}>{t}</span>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-center gap-3 border-t border-line bg-paper/60 px-6 py-4 sm:px-7">
                <Link href="/apply" className="btn h-11">{payOnly ? "Complete payment" : "Continue application"} <ArrowRight className="size-4" /></Link>
                <Link href="/emi-calculator" className="text-[14px] font-semibold text-brand-600 hover:underline">Check your EMI first</Link>
              </div>
            </div>
          ) : (
            apps.map((a) => <AppCard key={a.ref} a={a} />)
          )}
          {apps.length > 0 && (
            <DocumentUploads
              selfie={hasSelfie}
              docs={kycDocs.map((d) => ({ kind: d.kind, fileName: d.fileName, size: d.size, createdAt: d.createdAt }))}
            />
          )}
        </div>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-line bg-white p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-600"><Headset className="size-5" /></span>
              <div>
                <h2 className="text-[16px] font-bold">Talk to your advisor</h2>
                <p className="text-[13px] text-muted">{site.hours}</p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <a href={telHref(site.phone)} className="btn-outline h-11 text-[14px]"><Phone className="size-4" />{site.phone}</a>
              <a href={waHref(site.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-outline h-11 text-[14px]"><WhatsApp className="size-4 text-[#1fa855]" />WhatsApp us</a>
            </div>
          </div>

          <nav aria-label="Quick links" className="overflow-hidden rounded-2xl border border-line bg-white">
            {QUICK_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="flex items-center gap-3 border-b border-line px-5 py-3.5 text-[14.5px] font-medium last:border-b-0 hover:bg-paper">
                <l.icon className="size-4 text-brand-600" />
                {l.label}
                <ArrowRight className="ml-auto size-4 text-muted" />
              </Link>
            ))}
          </nav>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-[13.5px] leading-relaxed text-amber-900">
            <p className="flex items-center gap-2 font-bold"><Shield className="size-4" /> Stay safe</p>
            <p className="mt-2">
              Only the refundable processing fee is collected online, on this website. Never pay anyone extra to release a loan,
              and never share your OTP over a call.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

const statusLabel = (a: AppRow) =>
  a.status === "rejected" ? "Not approved" : a.status === "withdrawn" ? "Withdrawn" : (STATUS_FLOW.find((s) => s.key === a.status)?.label ?? a.status);

function FeeStrip({ a }: { a: AppRow }) {
  if (a.feeAmount <= 0) return null;

  if (a.paymentStatus === "refunded") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-green-50/70 px-6 py-3.5 text-[13px] text-green-900">
        <span className="flex items-center gap-2 font-semibold">
          <Check className="size-4 text-ok" strokeWidth={3} />
          {rupees(a.feeAmount)} processing fee refunded{a.refundedAt ? ` on ${fmtDate(a.refundedAt)}` : ""}
        </span>
        {a.refundId && <span className="font-mono text-[12px] text-green-800/80">Refund ID: {a.refundId}</span>}
      </div>
    );
  }

  if (a.paymentStatus === "forfeited" || a.status === "rejected" || a.status === "withdrawn") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-slate-50 px-6 py-3.5 text-[13px] text-slate-600">
        <span>{rupees(a.feeAmount)} processing fee paid · Not refundable (application not approved)</span>
        {a.paymentId && <span className="font-mono text-[12px]">Pay ID: {a.paymentId}</span>}
      </div>
    );
  }

  const approved = isApprovedStatus(a.status);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-brand-50/50 px-6 py-3.5 text-[13px] text-brand-900">
      <span>
        <b>{rupees(a.feeAmount)} processing fee paid</b> ·{" "}
        {approved ? "Loan approved — refund is being processed" : "100% refundable upon loan approval"}
      </span>
      {a.paymentId && <span className="font-mono text-[12px] text-brand-700/80">Pay ID: {a.paymentId}</span>}
    </div>
  );
}

function AppCard({ a }: { a: AppRow }) {
  const stopped = a.status === "rejected" || a.status === "withdrawn";
  const at = STATUS_FLOW.findIndex((s) => s.key === a.status);

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-6">
        <div>
          <p className="text-[13px] text-muted">Application no. <b className="font-semibold text-ink">{a.ref}</b></p>
          <p className="mt-1 font-heading text-[24px] font-bold">{inr(a.amount)}</p>
          {a.tenure && a.emi ? (
            <p className="text-[13.5px] font-medium text-brand-700">
              EMI {inr(a.emi)} × {a.tenure} months at {a.rate}% p.a.
              {a.requested && a.requested !== a.amount ? <span className="font-normal text-muted"> · asked for {inr(a.requested)}</span> : null}
            </p>
          ) : null}
          <p className="text-[13.5px] text-muted">Personal loan · {a.purpose} · Applied {fmtDate(a.created_at)}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${
            stopped ? "bg-slate-100 text-slate-600" : a.status === "disbursed" ? "bg-green-100 text-green-800" : "bg-brand-50 text-brand-700"
          }`}
        >
          {statusLabel(a)}
        </span>
      </div>

      {stopped ? (
        <p className="p-6 text-[14.5px] text-muted">
          {a.status === "rejected"
            ? "The lender could not approve this application. Your advisor can explain why and suggest next steps."
            : "This application was withdrawn."}
        </p>
      ) : (
        <ol className="grid gap-0 p-6 sm:grid-cols-5 sm:gap-2">
          {STATUS_FLOW.map((s, i) => {
            const done = i < at;
            const now = i === at;
            return (
              <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0 sm:block sm:pb-0">
                {/* connector */}
                <span aria-hidden className={`absolute top-7 bottom-0 left-[13px] w-0.5 sm:top-[13px] sm:right-0 sm:bottom-auto sm:left-7 sm:h-0.5 sm:w-auto ${i === STATUS_FLOW.length - 1 ? "hidden" : ""} ${done ? "bg-brand-600" : "bg-line"}`} />
                <span
                  className={`relative grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-bold ${
                    done ? "bg-brand-600 text-white" : now ? "bg-white text-brand-700 ring-2 ring-brand-600" : "bg-paper text-muted ring-1 ring-line"
                  }`}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <div className="sm:mt-3">
                  <p className={`text-[13.5px] leading-snug ${now ? "font-semibold text-ink" : done ? "text-ink" : "text-muted"}`}>{s.label}</p>
                  {now && <p className="mt-0.5 text-[12.5px] text-muted">{s.help}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <FeeStrip a={a} />
    </article>
  );
}
