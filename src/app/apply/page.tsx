import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplyForm } from "@/components/ApplyForm";
import { Clock, Percent, Shield } from "@/components/icons";
import { inrShort } from "@/lib/format";
import { OFFER_RATE, TENURE_TEXT } from "@/lib/offer";
import { getSite } from "@/lib/settings";
import { getCustomer } from "@/lib/session";
import { getDraft, hasDocument } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: "Apply for a Personal Loan Online",
    description: `Apply for a personal loan up to ${inrShort(site.maxAmount)} online. Verify your mobile, share your PAN and income details, take a live photo, see your instant offer with EMI options, and track online.`,
    alternates: { canonical: "/apply" },
  };
}

export default function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const FACTS = [
    { icon: Percent, t: `Fixed ${OFFER_RATE}% p.a. interest` },
    { icon: Clock, t: TENURE_TEXT },
    { icon: Shield, t: "RBI-regulated lenders only" },
  ];

  return (
    // Laptops: the whole section (breadcrumb → form → "Already applied?") fits one screen under the 73px sticky header.
    <section className="bg-paper lg:h-[calc(100dvh-73px)] lg:min-h-[600px]">
      <div className="wrap py-5 sm:py-6 lg:flex lg:h-full lg:flex-col lg:py-4">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 lg:mb-4">
          <div>
            <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
              <Link href="/" className="hover:text-brand-600">Home</Link> / <span>Apply</span>
            </nav>
            <h1 className="display mt-1 text-[26px] leading-tight sm:text-[30px] lg:text-[26px]">
              Personal loan <span className="text-brand-500">application</span>
            </h1>
            <p className="mt-0.5 text-[14px] text-muted">About 5 minutes. See your offer and EMI before you pay anything.</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {FACTS.map((f) => (
              <li key={f.t} className="flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[12.5px] font-medium">
                <f.icon className="size-3.5 text-brand-600" />
                {f.t}
              </li>
            ))}
          </ul>
        </header>

        <div className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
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
        hasSelfie={customer ? hasDocument(customer.phone, "selfie") : false}
      />
      <TrackLink loggedIn={!!customer} />
    </>
  );
}

function TrackLink({ loggedIn }: { loggedIn?: boolean }) {
  return (
    <p className="mt-4 text-center text-[13.5px] text-muted lg:mt-2.5 lg:ml-[270px]">
      {loggedIn ? (
        <>Already applied? <Link href="/dashboard" className="link">Track it in your dashboard</Link></>
      ) : (
        <>Already applied? <Link href="/login" className="link">Log in to track your application</Link></>
      )}
    </p>
  );
}
