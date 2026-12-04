import Link from "next/link";
import { SITE } from "@/config/site";

/** "F" monogram with a coin dot. Drawn in SVG so it stays sharp and weighs nothing. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <path d="M11.5 23V9.5h9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.5 16.2h6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="22" cy="21.5" r="1.9" fill="#fff" opacity=".8" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" aria-label={`${SITE.brand} home`} className="flex items-center gap-2.5">
      <LogoMark className={`size-8 ${light ? "text-white/15" : "text-brand-600"}`} />
      <span className={`font-heading text-[20px] font-bold tracking-[-0.02em] ${light ? "text-white" : "text-ink"}`}>
        Finora<span className={light ? "text-brand-200" : "text-brand-500"}> Money</span>
      </span>
    </Link>
  );
}
