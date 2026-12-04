import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";
import { Check } from "@/components/icons";
import { SITE } from "@/config/site";
import { getCustomer } from "@/lib/session";

export const metadata: Metadata = {
  title: "Customer Login",
  description: `Log in to ${SITE.brand} with your mobile number and OTP to track your loan application.`,
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

const PERKS = ["Track your application status", "See which step comes next", "Reach your advisor quickly"];

export default function LoginPage() {
  return (
    <section className="bg-paper">
      <div className="wrap grid items-center gap-10 py-12 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="hidden lg:block">
          <p className="kicker">My {SITE.brand}</p>
          <h2 className="display mt-3 text-[40px] leading-[1.12]">Your loan, <span className="text-brand-500">one tap away.</span></h2>
          <p className="mt-4 max-w-md text-[16px] text-muted">No passwords to remember. Log in with the mobile number you applied with and a one-time code.</p>
          <ul className="mt-7 space-y-3 text-[15.5px]">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="grid size-6 place-items-center rounded-full bg-brand-600 text-white"><Check className="size-3.5" strokeWidth={3} /></span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-md">
          <Suspense fallback={null}>
            <SkipIfLoggedIn />
          </Suspense>
          <LoginForm />
        </div>
      </div>
    </section>
  );
}

/** Already logged in? Go straight to the dashboard. */
async function SkipIfLoggedIn() {
  if (await getCustomer()) redirect("/dashboard");
  return null;
}
