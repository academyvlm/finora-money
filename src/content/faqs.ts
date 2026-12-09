import type { Site } from "@/config/site";
import { OFFER_RATE, TENURE_TEXT } from "@/lib/offer";

// Plain-text answers: used both on the page and in FAQPage structured data.
export const faqs = (site: Site): { q: string; a: string }[] => [
  {
    q: "Who will give me the loan?",
    a: `One of our RBI-regulated partner lenders listed on this page. ${site.brand} helps you apply; the lender alone decides approval, interest rate and amount.`,
  },
  {
    q: "What is the interest rate on a personal loan?",
    a: `A fixed ${OFFER_RATE}% per annum (reducing balance) on every plan, with EMI plans of ${TENURE_TEXT}. How much you can borrow depends on your income, existing EMIs and credit score; you see your exact offer and EMI before paying anything.`,
  },
  {
    q: "Are there any charges?",
    a: `To prevent fake and spam applications, ${site.brand} collects a one-time refundable processing fee online when you submit your application (the exact amount, including GST, is shown before you pay) — this is 100% refunded back to you once your loan is approved. Separately, the partner lender charges a loan processing fee of ${site.processingFee}, shown in your Key Fact Statement before you sign.`,
  },
  {
    q: "Someone asked me to pay an extra fee to release my loan. What do I do?",
    a: `Do not pay. Apart from the official refundable application fee paid directly on our website, neither we nor our lenders ever ask for extra money before disbursal. Report fraud at cybercrime.gov.in or call 1930.`,
  },
  {
    q: "What documents are needed?",
    a: "PAN card, Aadhaar, last 3 months' bank statement, and salary slips (salaried) or ITR (self-employed). Documents are uploaded only on the lender's own app or website.",
  },
  {
    q: "Will checking eligibility affect my CIBIL score?",
    a: "No. A lender runs a credit check only when you formally apply with them, and only with your consent.",
  },
  {
    q: "How long does disbursal take?",
    a: "Funds are credited directly to your bank account after the lender approves your application and you sign the loan agreement. The exact timeline is set by the lender and shared with you during the process.",
  },
];
