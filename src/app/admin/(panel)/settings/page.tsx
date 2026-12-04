import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsForms } from "@/components/admin/Settings";
import { AdminPage, PanelSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import { readBusiness, readLoan, readSecurity, settingsUpdatedAt } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AdminPage title="Settings" description="Your admin account, login security, and the contact details and loan figures shown across the website.">
      <Suspense fallback={<PanelSkeleton />}>
        <Settings />
      </Suspense>
    </AdminPage>
  );
}

async function Settings() {
  const me = await requireAdmin();
  return (
    <SettingsForms
      account={me}
      business={readBusiness()}
      loan={readLoan()}
      security={readSecurity()}
      updatedAt={settingsUpdatedAt()}
    />
  );
}
