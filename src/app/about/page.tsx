import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Eye, Headset, Heart, Shield, Sparkles, User, FileText, Banknote, Smartphone } from "@/components/icons";
import { PageHero } from "@/components/PageHero";
import { Photo } from "@/components/Photo";
import { SITE } from "@/config/site";

export const metadata: Metadata = {
  title: "About Us",
  description: `${SITE.brand} helps borrowers find the right personal loan from RBI-regulated banks and NBFCs, with clear charges and an advisor at every step.`,
  alternates: { canonical: "/about" },
};

const PROCESS = [
  { icon: User, t: "Apply", d: "Share your basic details online in about 3 minutes." },
  { icon: Headset, t: "Talk to an advisor", d: "We understand your need and suggest a suitable lender." },
  { icon: Smartphone, t: "Complete KYC", d: "Verify your documents on the lender's own platform." },
  { icon: Banknote, t: "Get funds", d: "The lender sanctions and disburses directly to your bank." },
];

export default function AboutPage() {
  const VALUES = [
    { icon: Shield, t: "Trust", d: `We work only with RBI-regulated lenders. Only a small processing fee applies at submission and is refunded on approval.` },
    { icon: Eye, t: "Transparency", d: "Interest rate, fees and EMI are explained before you sign anything." },
    { icon: Sparkles, t: "Simplicity", d: "A short online form, minimal documents and plain-language guidance." },
    { icon: Heart, t: "Customer first", d: "We recommend what suits your income and need, not what pays us most." },
  ];

  return (
    <>
      <PageHero
        crumb="About Us"
        title={<>Smarter borrowing, <span className="text-brand-500">made simple.</span></>}
        sub={`${SITE.brand} connects borrowers across India with RBI-regulated banks and NBFCs, and stays with you from enquiry to disbursal.`}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/apply" className="btn">Apply for Personal Loan <ArrowRight className="size-4" /></Link>
          <Link href="/contact" className="btn-outline">Contact Us</Link>
        </div>
      </PageHero>

      {/* Who we are */}
      <section className="py-16 sm:py-24">
        <div className="wrap grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Photo name="hero" alt="A Finora Money advisor explaining loan options to a customer" className="aspect-[8/5] rounded-3xl" />
          <div>
            <p className="kicker">Who we are</p>
            <h2 className="h2 mt-3">Honest loan guidance, without the jargon</h2>
            <p className="mt-4 text-muted">
              Getting a personal loan should not mean comparing confusing offers or worrying about hidden charges.{" "}
              {SITE.companyName} is a {SITE.role}. We help you understand what you can borrow, match you with a suitable
              lending partner and guide you through each step.
            </p>
            <p className="mt-4 text-muted">
              We are not a bank or NBFC. Every loan is sanctioned and disbursed by a regulated lender, and its terms are shared
              with you in a Key Fact Statement before you sign.
            </p>
          </div>
        </div>
      </section>

      {/* Mission & vision */}
      <section className="bg-brand-950 text-white">
        <div className="wrap grid gap-6 py-16 md:grid-cols-2">
          {[
            { t: "Our mission", d: "To make borrowing simple, transparent and fair for every Indian household, by pairing technology with a real person who guides you." },
            { t: "Our vision", d: "To be the most trusted partner between borrowers and regulated lenders, known for clear advice and zero surprises." },
          ].map((b) => (
            <div key={b.t} className="rounded-2xl border border-white/10 bg-white/[0.04] p-8">
              <h2 className="font-heading text-[22px] font-bold text-brand-200">{b.t}</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-white/80">{b.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="py-16 sm:py-24">
        <div className="wrap">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="h2">What we stand for</h2>
            <p className="mt-3 text-muted">The principles behind every recommendation we make.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <div key={v.t} className="rounded-2xl border border-line p-7">
                <span className="grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600"><v.icon className="size-5" /></span>
                <h3 className="mt-5 text-[18px] font-bold">{v.t}</h3>
                <p className="mt-2 text-[14.5px] text-muted">{v.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="bg-paper py-16 sm:py-24">
        <div className="wrap">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="h2">Designed around you</h2>
            <p className="mt-3 text-muted">Four clear steps, with an advisor by your side.</p>
          </div>
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS.map((s, i) => (
              <li key={s.t} className="rounded-2xl border border-line bg-white p-7">
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-full bg-brand-600 text-white"><s.icon className="size-5" /></span>
                  <span className="font-heading text-[32px] font-bold text-brand-100">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-[17px] font-bold">{s.t}</h3>
                <p className="mt-2 text-[14.5px] text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Regulatory */}
      <section className="py-16 sm:py-20">
        <div className="wrap max-w-3xl">
          <div className="flex items-start gap-4 rounded-2xl border border-line p-7">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><FileText className="size-5" /></span>
            <div className="text-[14.5px] text-muted">
              <h2 className="text-[17px] font-bold text-ink">Company information</h2>
              <p className="mt-2">{SITE.companyName} · CIN {SITE.cin}</p>
              <p className="mt-1">Lending partners: {SITE.lenders.map((l) => `${l.name} (RBI: ${l.rbi})`).join(", ")}</p>
              <p className="mt-3">
                Questions or concerns? <Link href="/contact" className="link">Contact us</Link> or see our{" "}
                <Link href="/grievance-redressal" className="link">grievance redressal</Link> process.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
