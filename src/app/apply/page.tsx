import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplyForm } from "@/components/ApplyForm";
import { Check, Clock, Headset, Percent, Phone, Shield } from "@/components/icons";
import { inrShort, telHref } from "@/lib/format";
import { getSite } from "@/lib/settings";
import { getCustomer } from "@/lib/session";
import { getDraft } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: "Apply for a Personal Loan Online",
    description: `Apply for a personal loan up to ${inrShort(site.maxAmount)} in 5 simple steps. Verify your mobile, share a few details, pay a refundable processing fee (returned on approval), and track online.`,
    alternates: { canonical: "/apply" },
  };
}

export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const site = await getSite();
  const NEED = ["PAN number", "Date of birth", "Income & employer", "Mobile & UPI/Card for fee"];

  const FACTS = [
    { icon: Percent, t: `Rates from ${site.minRate}% p.a.` },
    { icon: Clock, t: `Tenure ${site.minTenure} – ${site.maxTenure} months` },
    { icon: Shield, t: "RBI-regulated lenders only" },
  ];

  return (
    <section className="bg-paper lg:flex lg:min-h-[calc(100dvh-72px)] lg:items-center">
      <div className="wrap grid items-center gap-8 py-8 sm:py-10 lg:grid-cols-[1fr_1.3fr] lg:gap-14 lg:py-6">
        <aside>
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            <Link href="/" className="hover:text-brand-600">Home</Link> / <span>Apply</span>
          </nav>
          <h1 className="display mt-3 text-[32px] leading-[1.12] sm:text-[38px]">
            Apply for a personal loan <span className="text-brand-500">in 5 steps</span>
          </h1>
          <p className="mt-3 text-[15.5px] text-muted">
            Takes about 3 minutes. Track your application anytime by logging in with your mobile number.
          </p>

          <ul className="mt-6 hidden grid-cols-2 gap-x-5 gap-y-3 sm:grid">
            {FACTS.map((f) => (
              <li key={f.t} className="flex items-center gap-2.5 text-[14px] font-medium">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><f.icon className="size-4" /></span>
                {f.t}
              </li>
            ))}
          </ul>

          <div className="mt-6 hidden rounded-2xl border border-line bg-white p-5 lg:block">
            <h2 className="text-[14px] font-bold">Keep these handy</h2>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13.5px] text-ink/85">
              {NEED.map((n) => (
                <li key={n} className="flex items-center gap-2"><Check className="size-3.5 shrink-0 text-ok" strokeWidth={3} />{n}</li>
              ))}
            </ul>
            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-4 text-[13.5px]">
              <Headset className="size-4 text-brand-600" />
              <span className="text-muted">Need help applying?</span>
              <a href={telHref(site.phone)} className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"><Phone className="size-3.5" />{site.phone}</a>
            </div>
          </div>
        </aside>

        <div>
          {/* The form itself is static; only the optional prefill and login state wait on the request. */}
          <Suspense fallback={<><ApplyForm /><TrackLink /></>}>
            <PrefilledForm searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

async function PrefilledForm({ searchParams }: { searchParams: PageProps<"/apply">["searchParams"] }) {
  const [q, customer] = await Promise.all([searchParams, getCustomer()]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 40) : undefined);
  return (
    <>
      <ApplyForm
        prefill={{ amount: one(q.amount), purpose: one(q.purpose) }}
        verified={customer}
        draft={customer ? getDraft(customer.phone) : null}
      />
      <TrackLink loggedIn={!!customer} />
    </>
  );
}

function TrackLink({ loggedIn }: { loggedIn?: boolean }) {
  return (
    <p className="mt-3 text-center text-[14px] text-muted">
      {loggedIn ? (
        <>Already applied? <Link href="/dashboard" className="link">Track it in your dashboard</Link></>
      ) : (
        <>Already applied? <Link href="/login" className="link">Log in to track your application</Link></>
      )}
    </p>
  );
}
