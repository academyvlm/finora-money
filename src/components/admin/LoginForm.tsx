"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminLogin } from "@/app/actions";
import { SITE } from "@/config/site";
import { FormError } from "../fields";
import { Lock } from "../icons";

export function AdminLoginForm({
  devLogin,
  disabled,
}: {
  devLogin: { email: string; password: string } | null;
  disabled: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setError("Please enter your email and password.");
    setError("");
    startTransition(async () => {
      const res = await adminLogin(email, password);
      if (!res.ok) return setError(res.error);
      router.replace("/admin");
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mx-auto w-full max-w-lg rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_-16px_rgb(19_35_58/0.25)] sm:p-10"
    >
      <div className="text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-brand-50 text-brand-600"><Lock className="size-5" /></span>
        <h1 className="mt-4 text-[22px] font-bold">Admin login</h1>
        <p className="mt-1 text-[13.5px] text-muted">{SITE.brand} internal portal</p>
      </div>

      {disabled ? (
        <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13.5px] text-amber-900">
          Admin login is not available. Check the server log for the reason.
        </p>
      ) : (
        <>
          <div className="mt-6">
            <label htmlFor="admin-email" className="label">Email</label>
            <input
              id="admin-email"
              type="email"
              maxLength={254}
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@finoramoney.in"
              className="field"
              autoFocus
            />
          </div>
          <div className="mt-4">
            <label htmlFor="admin-password" className="label">Password</label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                maxLength={256}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="field pr-16"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 px-3 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
          <FormError>{error}</FormError>
          <button type="submit" disabled={pending} className="btn mt-6 w-full">
            {pending ? "Signing in…" : "Sign in"}
          </button>
          {devLogin && (
            <p className="mt-4 rounded-(--radius-ui) border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
              Development mode: sign in with <b className="whitespace-nowrap">{devLogin.email}</b> / <b className="whitespace-nowrap">{devLogin.password}</b>. Set <code>ADMIN_EMAIL</code> and{" "}
              <code>ADMIN_PASSWORD</code> to change it.
            </p>
          )}
        </>
      )}
    </form>
  );
}
