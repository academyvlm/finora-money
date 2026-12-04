import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminLoginForm } from "@/components/admin/LoginForm";
import { ADMIN_DEV_LOGIN, adminConfigProblem, adminDevFallback, isAdminSession } from "@/lib/admin";

export const metadata: Metadata = {
  title: "Admin Login",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <section data-admin className="grid min-h-dvh place-items-center bg-paper px-4 py-10">
      <Suspense fallback={<div className="h-96 w-full max-w-lg animate-pulse rounded-2xl bg-white" />}>
        <LoginGate />
      </Suspense>
    </section>
  );
}

async function LoginGate() {
  if (await isAdminSession()) redirect("/admin");
  const problem = adminConfigProblem();
  if (problem) console.error(`[admin] login disabled: ${problem}`); // details go to the server log, never to the page
  return <AdminLoginForm devLogin={adminDevFallback() ? ADMIN_DEV_LOGIN : null} disabled={!!problem} />;
}
