import type { ReactNode } from "react";

/** Standard admin page frame: width, padding, title row. */
export function AdminPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-8 lg:px-10 lg:py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="font-heading text-[24px] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[26px]">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-[14.5px] text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function PanelSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[84px] animate-pulse rounded-xl bg-white" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl bg-white" />
    </div>
  );
}

export function StatCard({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "warn" | "good" }) {
  const toneCls = tone === "warn" ? "text-amber-700" : tone === "good" ? "text-green-700" : "text-ink";
  return (
    <div className="rounded-xl border border-line bg-white p-4 sm:p-5">
      <dt className="text-[12.5px] font-medium text-muted">{label}</dt>
      <dd className={`mt-1.5 font-heading text-[22px] font-bold tabular-nums ${toneCls}`}>{value}</dd>
      {hint && <div className="mt-1 text-[12px] text-muted">{hint}</div>}
    </div>
  );
}
