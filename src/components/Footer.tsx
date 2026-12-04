import Link from "next/link";
import { fullAddress } from "@/config/site";
import { getSite } from "@/lib/settings";
import { telHref } from "@/lib/format";
import { Logo } from "./Logo";

async function Year() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

const COLS = [
  {
    t: "Product",
    links: [
      { href: "/apply", l: "Apply for personal loan" },
      { href: "/login", l: "Customer login" },
      { href: "/emi-calculator", l: "EMI calculator" },
      { href: "/#eligibility", l: "Eligibility & documents" },
      { href: "/#lenders", l: "Lending partners" },
    ],
  },
  {
    t: "Company",
    links: [
      { href: "/about", l: "About us" },
      { href: "/contact", l: "Contact us" },
      { href: "/#faq", l: "FAQs" },
      { href: "/raise-complaint", l: "Raise a complaint" },
      { href: "/grievance-redressal", l: "Grievance redressal" },
      { href: "/privacy-policy", l: "Privacy policy" },
      { href: "/terms", l: "Terms of use" },
    ],
  },
];

export async function Footer() {
  const site = await getSite();
  return (
    <footer className="bg-brand-950 text-[14px] text-slate-400">
      <div className="wrap grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs">{site.tagline} Personal loans from RBI-regulated lenders, with every charge explained upfront.</p>
        </div>

        {COLS.map((c) => (
          <nav key={c.t} aria-label={c.t}>
            <h2 className="mb-4 text-[13px] font-medium tracking-[0.08em] text-slate-500 uppercase">{c.t}</h2>
            <ul className="space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}><Link href={l.href} className="text-slate-300 transition-colors hover:text-white">{l.l}</Link></li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className="mb-4 text-[13px] font-medium tracking-[0.08em] text-slate-500 uppercase">Contact</h2>
          <address className="space-y-2.5 not-italic">
            <a href={telHref(site.phone)} className="block text-[17px] font-medium text-white hover:underline">{site.phone}</a>
            <a href={`mailto:${site.email}`} className="block text-slate-300 hover:text-white">{site.email}</a>
            <p>{site.hours}</p>
            <p>{fullAddress(site)}</p>
          </address>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="wrap space-y-3 py-8 text-[12.5px] leading-relaxed text-slate-500">
          <p>
            <span className="text-slate-400">Disclaimer:</span> {site.companyName} (“{site.brand}”) is a {site.role} and
            is not a bank or NBFC. Loans are sanctioned and disbursed solely by our partner lenders regulated by the Reserve
            Bank of India; approval, interest rate and terms are at their discretion. {site.brand} collects only a one-time
            refundable processing fee online upon application (100% refunded after loan approval). Never
            pay anyone extra to “release” a loan — report fraud at{" "}
            <a className="underline hover:text-slate-300" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a>{" "}
            or call 1930.
          </p>
          <p className="flex flex-wrap justify-between gap-2">
            <span>© <Year /> {site.companyName.replace(/\.$/, "")}. All rights reserved.</span>
            <span>CIN: {site.cin}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
