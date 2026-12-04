import Link from "next/link";
import type { ReactNode } from "react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="wrap max-w-3xl py-14 sm:py-20">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
        <Link href="/" className="hover:text-brand-600">Home</Link> / <span>{title}</span>
      </nav>
      <h1 className="display mt-4 text-[40px] leading-tight sm:text-[48px]">{title}</h1>
      <p className="mt-3 border-b border-line pb-6 text-[13px] text-muted">Last updated: {updated}</p>
      <div className="prose-legal mt-6">{children}</div>
    </article>
  );
}
