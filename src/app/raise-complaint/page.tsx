import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/icons";
import { ComplaintForm } from "@/components/MessageForms";
import { PageHero } from "@/components/PageHero";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "Raise a Complaint",
  description: `Register a complaint with ${SITE.brand} and get a complaint number. We acknowledge within 2 working days.`,
  alternates: { canonical: "/raise-complaint" },
};

const STEPS = [
  { t: "Submit", d: "You get a complaint number immediately." },
  { t: "Acknowledge", d: "We confirm receipt within 2 working days." },
  { t: "Resolve", d: "We aim to resolve it within 7 working days." },
  { t: "Escalate", d: "Not satisfied? Contact our Grievance Officer." },
];

export default function RaiseComplaintPage() {
  const g = SITE.grievanceOfficer;
  return (
    <>
      <PageHero crumb="Raise a Complaint" title="Raise a complaint" sub="Tell us what went wrong. Every complaint gets a tracking number and is reviewed by a senior team member." />

      <section className="py-14 sm:py-20">
        <div className="wrap grid items-start gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
          <ComplaintForm />

          <aside className="space-y-5">
            <div className="rounded-2xl border border-line bg-white p-6">
              <h2 className="text-[16px] font-bold">What happens next</h2>
              <ol className="mt-4 space-y-4">
                {STEPS.map((s, i) => (
                  <li key={s.t} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-[12px] font-bold text-white">{i + 1}</span>
                    <span className="text-[14px]"><b>{s.t}.</b> <span className="text-muted">{s.d}</span></span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-2xl border border-line bg-paper p-6 text-[14px] text-muted">
              <h2 className="text-[16px] font-bold text-ink">Grievance Officer</h2>
              <p className="mt-2">{g.name}</p>
              <p><a className="link" href={`mailto:${g.email}`}>{g.email}</a></p>
              <p>{g.phone}</p>
              <p className="mt-3">Full escalation path, including the RBI Ombudsman: <Link href="/grievance-redressal" className="link">Grievance Redressal</Link></p>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-[14px] text-amber-900">
              <Alert className="mt-0.5 size-5 shrink-0" />
              <p>Asked to pay extra money beyond the official refundable online fee? Do not pay. Report it here and at cybercrime.gov.in or call 1930.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
