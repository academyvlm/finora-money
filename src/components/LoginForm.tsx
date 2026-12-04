"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { login, requestOtp } from "@/app/actions";
import { DevOtp, FormError, OtpField, PhoneField } from "./fields";
import { ArrowRight, Lock } from "./icons";
import { useCountdown } from "./useCountdown";

export function LoginForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string>();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const resend = useCountdown();

  function send(p: string) {
    if (!/^[6-9]\d{9}$/.test(p)) return setError("Please enter a valid 10-digit mobile number.");
    setError("");
    startTransition(async () => {
      const res = await requestOtp(p);
      if (!res.ok) return setError(res.error);
      setPhone(p);
      setSent(true);
      setDevCode(res.devCode);
      resend.start(30);
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!sent) return send(String(f.get("phone") ?? ""));
    const code = String(f.get("otp") ?? "");
    if (!/^\d{6}$/.test(code)) return setError("Please enter the 6-digit OTP.");
    setError("");
    startTransition(async () => {
      const res = await login(phone, code);
      if (!res.ok) return setError(res.error);
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_-16px_rgb(19_35_58/0.25)] sm:p-8">
      <h1 className="display text-[28px] leading-tight">Customer login</h1>
      <p className="mt-2 text-[14.5px] text-muted">
        {sent ? <>We sent a 6-digit code to <b className="text-ink">+91 {phone}</b>.</> : "Log in with the mobile number you used to apply."}
      </p>

      <div className="mt-6 space-y-5">
        {!sent ? (
          <PhoneField autoFocus />
        ) : (
          <div>
            <OtpField autoFocus />
            <div className="mt-2 flex items-center justify-between text-[13px]">
              <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => { setSent(false); setDevCode(undefined); setError(""); }}>
                Change number
              </button>
              <button type="button" disabled={resend.left > 0 || pending} onClick={() => send(phone)} className="font-semibold text-brand-600 disabled:font-normal disabled:text-muted">
                {resend.left > 0 ? `Resend in ${resend.left}s` : "Resend OTP"}
              </button>
            </div>
            <DevOtp code={devCode} />
          </div>
        )}
      </div>

      <FormError>{error}</FormError>

      <button type="submit" disabled={pending} className="btn mt-6 w-full">
        {pending ? "Please wait…" : sent ? "Verify & log in" : <>Get OTP <ArrowRight className="size-4" /></>}
      </button>

      <p className="mt-6 border-t border-line pt-5 text-center text-[14px] text-muted">
        New here? <Link href="/apply" className="link">Apply for a personal loan</Link>
      </p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[12.5px] text-muted">
        <Lock className="size-3.5" /> We never ask for your password, PIN or OTP over a call.
      </p>
    </form>
  );
}
