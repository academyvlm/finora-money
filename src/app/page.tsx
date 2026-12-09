import type { Metadata } from "next";
import { OFFER_RATE, TENURES, TENURE_TEXT } from "@/lib/offer";
import Image from "next/image";
import Link from "next/link";
import { EmiCalculator } from "@/components/EmiCalculator";
import { JsonLd } from "@/components/JsonLd";
import { ApplyStart } from "@/components/ApplyStart";
import { Photo } from "@/components/Photo";
import {
  ArrowRight, Banknote, Check, Clock, Eye, FileText, Headset, Lock, Percent, Phone, Shield, Smartphone, User,
} from "@/components/icons";
import type { Site } from "@/config/site";
import { faqs } from "@/content/faqs";
import { getSite } from "@/lib/settings";
import { inrShort, telHref } from "@/lib/format";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const USES = ["Wedding", "Medical emergency", "Travel", "Home renovation", "Education", "Debt consolidation"];

const WHY = [
  { icon: Shield, t: "RBI-regulated lenders", d: "Loans are sanctioned only by registered banks and NBFCs." },
  { icon: Eye, t: "Transparent charges", d: "Rate, fees and EMI are shown before you sign." },
  { icon: FileText, t: "Minimal documents", d: "PAN, Aadhaar, bank statement and income proof." },
  { icon: Headset, t: "Personal advisor", d: "One point of contact from enquiry to disbursal." },
];

const STEPS = [
  { icon: User, t: "Fill the form", d: "Share basic details. It takes about a minute." },
  { icon: Headset, t: "Advisor call", d: "We match you with a suitable partner lender." },
  { icon: Smartphone, t: "KYC with lender", d: "Upload documents on the lender's own app or website." },
  { icon: Banknote, t: "Receive funds", d: "After approval, money is credited to your bank." },
];

const ELIGIBILITY = [
  "Indian resident aged 21 – 58 years",
  "Salaried, self-employed or business owner",
  "Regular monthly income (minimum set by lender)",
  "Credit score of 650 or above preferred",
];
const DOCUMENTS = [
  "PAN card",
  "Aadhaar card",
  "Last 3 months' bank statement",
  "Salary slips (salaried) or last 2 years' ITR (self-employed)",
];

const productLd = (site: Site) => ({
  "@context": "https://schema.org",
  "@type": "LoanOrCredit",
  name: "Personal Loan",
  loanType: "Personal Loan",
  provider: { "@id": `${site.url}/#org` },
  areaServed: "IN",
  currency: "INR",
  amount: { "@type": "MonetaryAmount", currency: "INR", minValue: site.minAmount, maxValue: site.maxAmount },
  annualPercentageRate: { "@type": "QuantitativeValue", minValue: OFFER_RATE, maxValue: OFFER_RATE, unitText: "PERCENT" },
  loanTerm: { "@type": "QuantitativeValue", minValue: TENURES[0], maxValue: TENURES.at(-1), unitCode: "MON" },
});

const faqLd = (list: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: list.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

function Title({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 className="h2">{title}</h2>
      {sub && <p className="mt-3 text-muted">{sub}</p>}
    </div>
  );
}

function Tick({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
        <Check className="size-3" strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}

export default async function Home() {
  const site = await getSite();
  const FAQS = faqs(site);
  const maxLakh = inrShort(site.maxAmount).replace(" L", " Lakh");

  const FACTS: { icon: typeof Banknote; k: string; v: string; tag?: "pill" }[] = [
    { icon: Banknote, k: "Loan amount", v: `Up to ${maxLakh}` },
    { icon: Percent, k: "Interest rate", v: `Fixed ${OFFER_RATE}% p.a.` },
    { icon: Clock, k: "Tenure", v: TENURE_TEXT },
  ];

  return (
    <>
      <JsonLd data={productLd(site)} />
      <JsonLd data={faqLd(FAQS)} />

      {/* ───────── Hero ───────── */}
      <section className="bg-paper">
        <div className="wrap grid items-center gap-10 pt-12 pb-10 sm:pt-16 sm:pb-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-10 lg:pt-16 lg:pb-12">
          <div>
            <span className="inline-block rounded-full border border-brand-200 bg-white px-4 py-1.5 text-[13px] font-medium text-brand-700">
              Instant Personal Loans
            </span>
            <h1 className="display mt-5 text-[38px] leading-[1.12] sm:text-[50px]">
              Personal Loan up to {maxLakh}, <span className="text-brand-500">Made Simple.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-muted">
              {site.brand} helps you find the right personal loan from our partner banks and NBFCs — with clear rates,
              minimal paperwork and an advisor to guide you at every step.
            </p>
            <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
              <Link href="/apply" className="btn">Apply for Personal Loan</Link>
              <Link href="/#emi" className="btn-outline">Calculate EMI</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[14px] font-medium text-ink/80">
              {["Quick process", "Minimal documents"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="size-4 text-ok" strokeWidth={3} />{t}</li>
              ))}
            </ul>
          </div>
          <Photo name="hero" alt="Loan advisor explaining personal loan eligibility, documents and EMI plan to a customer" priority sizes="(min-width: 1024px) 60vw, 100vw" className="aspect-[8/5] rounded-3xl shadow-[0_20px_40px_-20px_rgb(19_35_58/0.35)]" />
        </div>
      </section>

      {/* ───────── Key facts ───────── */}
      <section aria-label="Key facts" className="border-b border-line">
        <dl className="wrap grid grid-cols-3 gap-x-4 gap-y-5 py-6 lg:gap-x-6">
          {FACTS.map((f) => (
            <div key={f.k} className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3.5 lg:border-l lg:border-line lg:pl-6 lg:first:border-l-0 lg:first:pl-0">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600 sm:size-12"><f.icon className="size-[18px] sm:size-5" /></span>
              <div className="flex min-w-0 flex-col-reverse">
                {f.tag ? (
                  <dt className="mt-1 w-fit rounded-full bg-green-50 px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-green-700 ring-1 ring-green-200">{f.k}</dt>
                ) : (
                  <dt className="text-[12.5px] text-muted sm:text-[13px]">{f.k}</dt>
                )}
                <dd className="font-heading text-[15px] leading-snug font-bold whitespace-nowrap sm:text-[17px]">{f.v}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* ───────── Product + application ───────── */}
      <section className="py-16 sm:py-24">
        <div className="wrap">
          <Title title="Apply for a Personal Loan" sub="Check your eligibility in a minute." />
          <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-[1.15fr_1fr]">
            <article className="grid overflow-hidden rounded-2xl border border-line bg-paper sm:grid-cols-[1.1fr_1fr]">
              <div className="p-7 sm:p-8">
                <span className="grid size-12 place-items-center rounded-full bg-brand-600 text-white"><User className="size-5" /></span>
                <h3 className="mt-5 text-[22px] font-bold text-brand-700">Personal Loan</h3>
                <p className="mt-2 text-[14.5px] text-muted">An unsecured loan for your personal needs, repaid in fixed monthly EMIs.</p>
                <ul className="mt-5 space-y-2.5 text-[14.5px]">
                  <Tick>Loans up to {maxLakh}</Tick>
                  <Tick>Fixed {OFFER_RATE}% p.a. interest</Tick>
                  <Tick>EMI plans of {TENURE_TEXT}</Tick>
                  <Tick>No collateral required</Tick>
                </ul>
                <p className="mt-6 text-[12.5px] font-semibold tracking-wide text-muted uppercase">Use it for</p>
                <p className="mt-1.5 text-[14px] text-ink/80">{USES.join(" · ")}</p>
              </div>
              <div className="grid place-items-center bg-[linear-gradient(160deg,#dcebfd,#bcd6fa)] p-5 sm:p-4">
                <Image
                  src="/images/personal.png"
                  alt="Phone showing a personal loan EMI of ₹14,404 a month for ₹3,00,000 over 24 months"
                  width={1199}
                  height={1312}
                  sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 90vw"
                  className="h-auto w-full max-w-sm rounded-2xl shadow-[0_16px_32px_-16px_rgb(19_35_58/0.45)]"
                />
              </div>
            </article>
            <ApplyStart />
          </div>
        </div>
      </section>

      {/* ───────── Why choose us ───────── */}
      <section className="bg-brand-950 text-white">
        <div className="wrap grid gap-10 py-14 lg:grid-cols-[1fr_3fr] lg:items-center lg:gap-6">
          <div>
            <h2 className="font-heading text-[28px] leading-tight font-bold">Why choose <span className="text-brand-200">{site.brand}?</span></h2>
            <p className="mt-3 text-[14.5px] text-white/65">Honest guidance and regulated lenders — nothing hidden.</p>
          </div>
          <div className="grid grid-cols-2 gap-y-8 lg:grid-cols-4">
            {WHY.map((w) => (
              <div key={w.t} className="border-white/10 px-4 text-center lg:border-l">
                <span className="mx-auto grid size-12 place-items-center rounded-full border border-white/20 text-brand-200"><w.icon className="size-5" /></span>
                <h3 className="mt-4 text-[15px] font-semibold">{w.t}</h3>
                <p className="mt-1.5 text-[13.5px] text-white/60">{w.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── How it works ───────── */}
      <section id="how" className="py-16 sm:py-24">
        <div className="wrap">
          <Title title="Simple Steps to Get Your Loan" sub="A clear, transparent process from start to finish." />
          <div className="relative mt-14">
            <div aria-hidden className="absolute top-8 right-[12.5%] left-[12.5%] hidden h-px bg-line lg:block" />
            <ol className="relative grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.t} className="text-center">
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-600 text-white ring-8 ring-white"><s.icon className="size-6" /></span>
                  <p className="mt-5 text-[13px] font-semibold text-brand-500">Step {i + 1}</p>
                  <h3 className="mt-1 text-[17px] font-bold">{s.t}</h3>
                  <p className="mx-auto mt-2 max-w-56 text-[14px] text-muted">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ───────── EMI calculator ───────── */}
      <section id="emi" className="bg-paper py-16 sm:py-24">
        <div className="wrap">
          <Title title="Personal Loan EMI Calculator" sub="Plan your monthly repayment before you apply." />
          <div className="mt-12"><EmiCalculator /></div>
          <p className="mt-4 text-center text-[14px]"><Link href="/emi-calculator" className="link">Learn how EMI is calculated</Link></p>
        </div>
      </section>

      {/* ───────── Eligibility ───────── */}
      <section id="eligibility" className="py-16 sm:py-24">
        <div className="wrap">
          <Title title="Eligibility & Documents" sub="Typical requirements across our partner lenders. Final criteria are set by each lender." />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {[
              { t: "Eligibility criteria", icon: User, items: ELIGIBILITY },
              { t: "Documents required", icon: FileText, items: DOCUMENTS },
            ].map((b) => (
              <div key={b.t} className="rounded-2xl border border-line p-7 sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-600"><b.icon className="size-5" /></span>
                  <h3 className="text-[19px] font-bold">{b.t}</h3>
                </div>
                <ul className="mt-6 space-y-3.5 text-[15px]">
                  {b.items.map((it) => <Tick key={it}>{it}</Tick>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── Lenders + fraud notice ───────── */}
      <section id="lenders" className="bg-paper py-16 sm:py-24">
        <div className="wrap">
          <Title title="Our Lending Partners" sub={`Loans are sanctioned and disbursed only by these RBI-regulated entities. ${site.brand} acts as their ${site.role}.`} />
          <ul className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
            {site.lenders.map((l) => (
              <li key={l.name} className="flex items-center gap-4 rounded-xl border border-line bg-white p-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Shield className="size-5" /></span>
                <span>
                  <b className="block font-heading">{l.name}</b>
                  <span className="text-[13px] text-muted">RBI Reg.: {l.rbi}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mx-auto mt-8 flex max-w-3xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-[14px] text-amber-900">
            <Lock className="mt-0.5 size-5 shrink-0" />
            <p>
              <b>Beware of fraud:</b> {site.brand} collects only a one-time refundable processing fee online during
              application (100% refunded once your loan is approved). Never pay any extra money to individuals to “release” a loan — report fraud at cybercrime.gov.in or call 1930.
            </p>
          </div>
        </div>
      </section>

      {/* ───────── FAQ ───────── */}
      <section id="faq" className="py-16 sm:py-24">
        <div className="wrap max-w-3xl">
          <Title title="Frequently Asked Questions" />
          <div className="mt-10 space-y-3">
            {FAQS.map((f, i) => (
              <details key={f.q} open={i === 0} className="group rounded-xl border border-line bg-white px-6 py-4 open:border-brand-200 open:bg-brand-50/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-heading text-[15.5px] font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden className="text-[22px] leading-none font-normal text-brand-600 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[15px] text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── CTA ───────── */}
      <section className="pb-16 sm:pb-24">
        <div className="wrap">
          <div className="flex flex-col gap-6 rounded-2xl bg-brand-600 px-8 py-10 text-white sm:px-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-heading text-[26px] font-bold sm:text-[30px]">Ready to apply for your personal loan?</h2>
              <p className="mt-2 text-white/75">Check your eligibility online, or speak to our advisor.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/apply" className="inline-flex h-12 items-center gap-2 rounded-(--radius-ui) bg-white px-6 font-semibold text-brand-700 transition-colors hover:bg-brand-50">
                Apply Now <ArrowRight className="size-4" />
              </Link>
              <a href={telHref(site.phone)} className="inline-flex h-12 items-center gap-2 rounded-(--radius-ui) border border-white/40 px-6 font-semibold transition-colors hover:bg-white/10">
                <Phone className="size-4" /> {site.phone}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
