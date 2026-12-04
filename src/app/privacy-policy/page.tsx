import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/config/site";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${SITE.brand} collects, uses and protects your personal information.`,
  alternates: { canonical: "/privacy-policy" },
};

// TODO(client): have this reviewed by a lawyer before going live (DPDP Act 2023 + RBI Digital Lending Directions).
export default async function Privacy() {
  const site = await getSite();
  return (
    <LegalPage title="Privacy Policy" updated="1 December 2026">
      <p>{SITE.companyName} (“{SITE.brand}”, “we”) respects your privacy. This policy explains what we collect and why.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Details you enter in our enquiry form: name, mobile number, city, income range, employment type and loan amount.</li>
        <li>Basic technical data such as the page you submitted the form from.</li>
      </ul>
      <p>We do not collect Aadhaar or bank statements on this website; KYC documents are submitted only on the partner lender&apos;s own platform. The refundable application fee is processed securely via Razorpay, and we store only the payment order and transaction reference IDs (never your card, UPI PIN, or bank credentials).</p>
      <h2>How we use it</h2>
      <ul>
        <li>To contact you by call, SMS or WhatsApp about your loan request, with your consent.</li>
        <li>To share your enquiry with the partner lenders listed on our website so they can assess your application.</li>
      </ul>
      <p>We do not sell your data and do not share it with anyone other than our listed partner lenders, except where required by law.</p>
      <h2>Retention &amp; your rights</h2>
      <p>We keep enquiry data only as long as needed for the purpose above or as required by law. You can ask us to access, correct or delete your data, or withdraw consent, by writing to {site.email}.</p>
      <h2>Contact</h2>
      <p>For privacy questions, contact our Grievance Officer, {SITE.grievanceOfficer.name}, at {SITE.grievanceOfficer.email}.</p>
    </LegalPage>
  );
}
