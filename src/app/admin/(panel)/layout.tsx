import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/Sidebar";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

/** Shell for every signed-in admin page: sidebar + content. Each page also checks the session itself. */
export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-admin className="min-h-dvh bg-paper lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Suspense fallback={<aside className="hidden border-r border-line bg-white lg:block" />}>
        <Sidebar />
      </Suspense>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

async function Sidebar() {
  const me = await requireAdmin();
  return <AdminSidebar name={me.name} email={me.email} />;
}
