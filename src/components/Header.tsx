import Link from "next/link";
import { Suspense } from "react";
import { getCustomer } from "@/lib/session";
import { getSite } from "@/lib/settings";
import { telHref } from "@/lib/format";
import { Logo } from "./Logo";
import { Menu, Phone, User } from "./icons";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/emi-calculator", label: "EMI Calculator" },
  { href: "/#faq", label: "FAQs" },
  { href: "/contact", label: "Contact Us" },
];

const MOBILE_EXTRA = [
  { href: "/apply", label: "Apply for Personal Loan" },
  { href: "/raise-complaint", label: "Raise a Complaint" },
];

export async function Header() {
  const site = await getSite();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="wrap flex h-[72px] items-center gap-8">
        <Logo />
        <nav aria-label="Main" className="mx-auto hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-[14.5px] font-medium text-ink/80 transition-colors hover:text-brand-600">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5 sm:gap-3 lg:ml-0">
          <a href={telHref(site.phone)} className="hidden items-center gap-2 pr-2 text-[14.5px] font-semibold text-ink 2xl:flex">
            <span className="grid size-9 place-items-center rounded-full bg-brand-50 text-brand-600"><Phone className="size-4" /></span>
            {site.phone}
          </a>
          {/* The shell shows Login; logged-in visitors get their account button streamed in its place. */}
          <Suspense fallback={<LoginLink />}>
            <AccountLink />
          </Suspense>
          <Link href="/apply" className="btn hidden h-10 px-4 text-[14px] min-[360px]:inline-flex sm:h-11 sm:px-5 sm:text-[14.5px]">Apply Now</Link>
          {/* CSS-only mobile menu */}
          <details className="relative lg:hidden">
            <summary aria-label="Menu" className="grid size-11 cursor-pointer list-none place-items-center rounded-(--radius-ui) border border-line [&::-webkit-details-marker]:hidden">
              <Menu className="size-5" />
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 mt-2 w-64 rounded-(--radius-ui) border border-line bg-white py-2 shadow-lg">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="block px-4 py-2.5 text-[15px] hover:bg-paper">{n.label}</Link>
              ))}
              <div className="my-2 border-t border-line" />
              {MOBILE_EXTRA.map((n) => (
                <Link key={n.href} href={n.href} className="block px-4 py-2.5 text-[15px] hover:bg-paper">{n.label}</Link>
              ))}
              <div className="px-3 pt-2 pb-1">
                <Suspense fallback={<LoginLink mobile />}>
                  <AccountLink mobile />
                </Suspense>
              </div>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

function LoginLink({ mobile }: { mobile?: boolean }) {
  return mobile ? (
    <Link href="/login" className="btn-outline h-11 w-full text-[14.5px]"><User className="size-4" /> Customer Login</Link>
  ) : (
    <Link href="/login" className="btn-outline hidden h-11 px-4 text-[14.5px] sm:inline-flex">
      <User className="size-4" /> Login
    </Link>
  );
}

/** "My account" for a logged-in customer (links to their dashboard), otherwise the Login button. */
async function AccountLink({ mobile }: { mobile?: boolean }) {
  const customer = await getCustomer();
  if (!customer) return <LoginLink mobile={mobile} />;
  const first = customer.name?.split(" ")[0];
  const initial = (first?.[0] ?? "").toUpperCase();
  return mobile ? (
    <Link href="/dashboard" className="btn-outline h-11 w-full text-[14.5px]"><User className="size-4" /> My dashboard</Link>
  ) : (
    <Link href="/dashboard" className="btn-outline hidden h-11 gap-2 pr-4 pl-1.5 text-[14.5px] sm:inline-flex" title="My dashboard">
      <span className="grid size-8 place-items-center rounded-full bg-brand-600 text-[13px] font-bold text-white">
        {initial || <User className="size-4" />}
      </span>
      {first ? `Hi, ${first}` : "My account"}
    </Link>
  );
}
