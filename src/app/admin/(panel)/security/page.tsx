import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { adminLogoutEverywhere } from "@/app/actions";
import { AdminPage, PanelSkeleton, StatCard } from "@/components/admin/ui";
import { activeAdminSessions, failedAdminLoginsSince, recentAdminLogins, requireAdmin } from "@/lib/admin";
import { fmtIST } from "@/lib/format";
import { readSecurity } from "@/lib/settings";

export const metadata: Metadata = { title: "Security" };

export default function SecurityPage() {
  return (
    <AdminPage
      title="Security"
      description="Who has signed in to the admin panel, and from where. Watch for successful logins you don't recognise."
      actions={
        <form action={adminLogoutEverywhere}>
          <button className="inline-flex h-10 items-center rounded-lg border border-red-200 bg-white px-4 text-[13.5px] font-semibold text-red-700 transition-colors hover:bg-red-50">
            Sign out all devices
          </button>
        </form>
      }
    >
      <Suspense fallback={<PanelSkeleton />}>
        <SecurityOverview />
      </Suspense>
    </AdminPage>
  );
}

async function SecurityOverview() {
  await requireAdmin();
  const logins = recentAdminLogins(50);
  const sec = readSecurity();
  const failed24h = failedAdminLoginsSince(24);
  const lastOk = logins.find((l) => l.ok);

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active sessions" value={activeAdminSessions()} hint="Signed-in browsers right now" />
        <StatCard label="Failed logins (24h)" value={failed24h} tone={failed24h > 0 ? "warn" : "good"} />
        <StatCard label="Last successful login" value={<span className="text-[16px]">{lastOk ? fmtIST(lastOk.at) : "—"}</span>} hint={lastOk ? `from ${lastOk.ip}` : undefined} />
        <StatCard label="Lockout rule" value={<span className="text-[16px]">{sec.maxFailsPerIp} tries / {sec.lockMinutes} min</span>} hint={<>Change in <Link className="link" href="/admin/settings#security">Settings</Link></>} />
      </dl>

      <section className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-ink">Login activity</h2>
          <span className="text-[12.5px] text-muted">Last {logins.length} attempts · kept 90 days</span>
        </div>
        <div className="hidden grid-cols-[1fr_1fr_1.5fr_0.7fr] gap-4 bg-paper px-5 py-2.5 text-[11.5px] font-semibold tracking-wide text-muted uppercase sm:grid">
          <span>When</span>
          <span>IP address</span>
          <span>Email entered</span>
          <span>Result</span>
        </div>
        {logins.length === 0 ? (
          <p className="p-10 text-center text-[14px] text-muted">No login attempts recorded yet.</p>
        ) : (
          <ul className="divide-y divide-line text-[13.5px]">
            {logins.map((l, i) => (
              <li key={i} className="grid grid-cols-2 gap-x-4 gap-y-1 px-5 py-3 sm:grid-cols-[1fr_1fr_1.5fr_0.7fr] sm:items-center">
                <span className="text-ink">{fmtIST(l.at)}</span>
                <span className="font-mono text-[12.5px] text-slate-600">{l.ip}</span>
                <span className="truncate text-muted">{l.email}</span>
                <span>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${l.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                    <span className={`size-1.5 rounded-full ${l.ok ? "bg-green-500" : "bg-red-500"}`} />
                    {l.ok ? "Success" : "Failed"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
