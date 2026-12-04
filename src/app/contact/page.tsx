import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone, WhatsApp } from "@/components/icons";
import { ContactForm } from "@/components/MessageForms";
import { PageHero } from "@/components/PageHero";
import { SITE, fullAddress } from "@/config/site";
import { telHref, waHref } from "@/lib/format";
import { getSite } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: "Contact Us",
    description: `Call, WhatsApp or email ${SITE.brand}. ${site.hours}.`,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage() {
  const site = await getSite();
  const CARDS = [
    { icon: Phone, t: "Call us", v: site.phone, href: telHref(site.phone), sub: site.hours },
    { icon: WhatsApp, t: "WhatsApp", v: "Chat with an advisor", href: waHref(site.whatsapp), sub: "Quick replies in working hours", ext: true },
    { icon: Mail, t: "Email", v: site.email, href: `mailto:${site.email}`, sub: "We reply within one working day" },
    {
      icon: MapPin,
      t: "Visit us",
      v: fullAddress(site),
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(site))}`,
      sub: "By appointment",
      ext: true,
    },
  ];

  return (
    <>
      <PageHero crumb="Contact Us" title={<>We&apos;re here to <span className="text-brand-500">help.</span></>} sub="Questions about a loan, your application or our process? Reach us any way you like." />

      <section className="py-14 sm:py-20">
        <div className="wrap grid items-start gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-12">
          <div className="space-y-4">
            {CARDS.map((c) => (
              <a
                key={c.t}
                href={c.href}
                {...(c.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="flex items-start gap-4 rounded-2xl border border-line bg-white p-5 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><c.icon className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold tracking-wide text-muted uppercase">{c.t}</span>
                  <span className="mt-0.5 block font-semibold break-words text-ink">{c.v}</span>
                  <span className="mt-0.5 block text-[13.5px] text-muted">{c.sub}</span>
                </span>
              </a>
            ))}
            <div className="flex items-start gap-4 rounded-2xl border border-line bg-paper p-5 text-[14px] text-muted">
              <Clock className="mt-0.5 size-5 shrink-0 text-brand-600" />
              <p>
                Have a complaint? Please use our <Link href="/raise-complaint" className="link">complaint form</Link> so it gets a
                tracking number and is handled under our grievance policy.
              </p>
            </div>
          </div>

          <ContactForm />
        </div>
      </section>
    </>
  );
}
