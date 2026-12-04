import Link from "next/link";
import type { ReactNode } from "react";

export function PageHero({ crumb, title, sub, children }: { crumb: string; title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-b border-line bg-[linear-gradient(to_bottom,white,var(--color-paper))]">
      <div className="wrap py-12 sm:py-16">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
          <Link href="/" className="hover:text-brand-600">Home</Link> / <span>{crumb}</span>
        </nav>
        <h1 className="display mt-4 max-w-3xl text-[36px] leading-[1.12] sm:text-[48px]">{title}</h1>
        {sub && <p className="mt-4 max-w-2xl text-[16.5px] text-muted">{sub}</p>}
        {children}
      </div>
    </section>
  );
}
