import type { Metadata } from "next";
import { Suspense } from "react";
import { Applications } from "@/components/admin/Applications";
import { AdminPage, PanelSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import { allApplications } from "@/lib/store";

export const metadata: Metadata = { title: "Applications" };

export default function ApplicationsPage({ searchParams }: PageProps<"/admin/applications">) {
  return (
    <AdminPage title="Applications & refunds" description="Move applications through review, approve loans and refund the application fee.">
      <Suspense fallback={<PanelSkeleton />}>
        <ApplicationList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function ApplicationList({ searchParams }: { searchParams: PageProps<"/admin/applications">["searchParams"] }) {
  await requireAdmin();
  const q = (await searchParams).q;
  const query = typeof q === "string" ? q.slice(0, 40) : "";
  return <Applications key={query} apps={allApplications()} initialQuery={query} />;
}
