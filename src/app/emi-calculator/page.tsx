import type { Metadata } from "next";
import Link from "next/link";
import { EmiCalculator } from "@/components/EmiCalculator";
import { JsonLd } from "@/components/JsonLd";
import { SITE } from "@/config/site";
import { emi, inr } from "@/lib/format";

export const metadata: Metadata = {
  title: "Personal Loan EMI Calculator – Monthly EMI, Interest & Total Cost",
  description:
    "Calculate your personal loan EMI instantly. See monthly instalment, total interest and total payable for any loan amount, interest rate and tenure.",
  alternates: { canonical: "/emi-calculator" },
};

const EX = { p: 5_00_000, r: 12, n: 36 };
const exEmi = emi(EX.p, EX.r, EX.n);

export default function EmiPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: `${SITE.brand} EMI Calculator`,
          url: `${SITE.url}/emi-calculator`,
          applicationCategory: "FinanceApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: 0, priceCurrency: "INR" },
        }}
      />
      <section className="border-b border-line bg-[linear-gradient(to_bottom,white,var(--color-paper))] py-12 sm:py-16">
        <div className="wrap">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
            <Link href="/" className="hover:text-brand-600">Home</Link> / <span>EMI Calculator</span>
          </nav>
          <h1 className="display mt-4 text-[40px] leading-tight sm:text-[52px]">Personal loan EMI calculator</h1>
          <p className="mt-4 max-w-2xl text-[17px] text-muted">
            Move the sliders to see your monthly EMI, total interest and total amount payable. Results update instantly.
          </p>
          <div className="mt-10"><EmiCalculator /></div>
        </div>
      </section>

      <article className="wrap max-w-3xl py-16 prose-legal">
        <h2>How is EMI calculated?</h2>
        <p>Lenders use the reducing-balance formula:</p>
        <p className="rounded-lg border border-line bg-paper p-5 text-center font-heading text-lg font-semibold text-ink!">EMI = P × r × (1 + r)<sup>n</sup> ÷ [(1 + r)<sup>n</sup> − 1]</p>
        <ul>
          <li><b>P</b> – loan amount (principal)</li>
          <li><b>r</b> – monthly interest rate (annual rate ÷ 12 ÷ 100)</li>
          <li><b>n</b> – tenure in months</li>
        </ul>
        <h2>Example</h2>
        <p>
          For a loan of {inr(EX.p)} at {EX.r}% p.a. for {EX.n} months, the EMI is <b>{inr(exEmi)}</b>. You pay{" "}
          {inr(exEmi * EX.n - EX.p)} as interest and {inr(exEmi * EX.n)} in total.
        </p>
        <h2>How to lower your EMI</h2>
        <ul>
          <li>Choose a longer tenure – EMI drops, but total interest rises.</li>
          <li>Keep a good credit score to qualify for a lower interest rate.</li>
          <li>Borrow only what you need; prepay when you have surplus funds (check the lender&apos;s foreclosure charges).</li>
        </ul>
        <p className="text-sm">
          Results are indicative. Your actual rate and EMI are decided by the lender and shown in the Key Fact Statement.{" "}
          <Link href="/apply" className="link">Check your eligibility →</Link>
        </p>
      </article>
    </>
  );
}
