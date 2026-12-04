import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerTracker } from "@/components/admin/Customers";
import { AdminPage, PanelSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import { customerJourneys } from "@/lib/store";

export const metadata: Metadata = { title: "Customers" };

export default function CustomersPage() {
  return (
    <AdminPage title="Customers" description="Everyone who has started with Finora Money, the step they reached, and their details.">
      <Suspense fallback={<PanelSkeleton />}>
        <Customers />
      </Suspense>
    </AdminPage>
  );
}

async function Customers() {
  await requireAdmin();
  return <CustomerTracker customers={customerJourneys()} />;
}
