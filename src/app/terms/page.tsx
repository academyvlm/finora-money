import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { SITE } from "@/config/site";
import { getSite } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `Terms governing the use of the ${SITE.brand} website and services.`,
  alternates: { canonical: "/terms" },
};

// TODO(client): have this reviewed by a lawyer before going live.
export default async function Terms() {
  const site = await getSite();
  return (
    <LegalPage title="Terms of Use" updated="1 December 2026">
      <p>By using this website you agree to these terms.</p>
      <h2>Our role</h2>
      <p>{SITE.brand} is a {SITE.role}. We are not a bank or NBFC and do not lend money. Loans are sanctioned and disbursed solely by our partner lenders, who decide approval, amount, interest rate and all other terms.</p>
      <h2>Refundable application processing fee</h2>
      <p>
        To prevent fake and spam submissions, {SITE.brand} collects a one-time application processing fee online via Razorpay when you submit a loan application. The exact amount, including GST, depends on the loan amount and is shown on the payment step before you pay.
        This fee (including GST) is <b>100% refunded</b> to your original payment method once your loan is approved by a partner lender.
        The fee is non-refundable if an application is fake, contains inaccurate details, is withdrawn, or is not approved.
        Separately, any lender processing fee is charged by the lender, disclosed in the Key Fact Statement and deducted from the loan amount.
      </p>
      <h2>Information on this site</h2>
      <p>Rates, amounts and EMI figures shown are indicative. Your actual offer depends on the lender&apos;s credit assessment.</p>
      <h2>Your responsibilities</h2>
      <p>You agree to provide accurate information and to use this website only for lawful purposes.</p>
      <h2>Contact</h2>
      <p>Questions about these terms: {site.email}.</p>
    </LegalPage>
  );
}
