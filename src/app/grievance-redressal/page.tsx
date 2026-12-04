import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/config/site";
import { telHref } from "@/lib/format";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Grievance Redressal",
  description: `How to raise a complaint with ${SITE.brand} and escalate it.`,
  alternates: { canonical: "/grievance-redressal" },
};

export default async function Grievance() {
  const site = await getSite();
  const g = SITE.grievanceOfficer;
  return (
    <LegalPage title="Grievance Redressal" updated="1 December 2026">
      <p>We aim to resolve every concern quickly and fairly.</p>
      <h2>Step 1 – Customer support</h2>
      <p>Write to <a className="link" href={`mailto:${site.email}`}>{site.email}</a> or call <a className="link" href={telHref(site.phone)}>{site.phone}</a> ({site.hours}).</p>
      <h2>Step 2 – Grievance Officer</h2>
      <p>If your issue is not resolved within 7 working days, contact our Grievance Officer:</p>
      <ul>
        <li>Name: {g.name}</li>
        <li>Email: <a className="link" href={`mailto:${g.email}`}>{g.email}</a></li>
        <li>Phone: {g.phone}</li>
      </ul>
      <h2>Step 3 – Lender &amp; RBI</h2>
      <p>For complaints about the loan itself, you may also contact the lender&apos;s grievance officer (details are in your loan agreement / Key Fact Statement). If not resolved within 30 days, you can file a complaint under the RBI Integrated Ombudsman Scheme at <a className="link" href="https://cms.rbi.org.in" target="_blank" rel="noopener noreferrer">cms.rbi.org.in</a>.</p>
      <h2>Fraud</h2>
      <p>Apart from the official refundable processing fee paid online on our site, if anyone asks you to pay extra money to get or release a loan, do not pay. Report it at <a className="link" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a> or call 1930.</p>
    </LegalPage>
  );
}
