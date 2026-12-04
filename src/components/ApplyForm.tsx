"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { completeApplicationPayment, requestOtp, saveApplicationDraft, startApplicationPayment, verifyApplicant } from "@/app/actions";
import { feeFor, rupees } from "@/lib/fee";
import { EMPLOYMENT, PURPOSES, checkLead, checkStep, resumeStep, type Draft } from "@/lib/forms";
import { DevOtp, FormError, OtpField, PhoneField } from "./fields";
import { ArrowRight, Check, Lock, Shield } from "./icons";
import { useCountdown } from "./useCountdown";
import { useSite } from "./SiteProvider";

// Step 0 (name + mobile + OTP) comes first so every verified number is saved as a lead.
// Steps 1–4 are validated by checkStep(step - 1).
const STEPS = [{ t: "Mobile" }, { t: "Loan" }, { t: "Personal" }, { t: "Income" }, { t: "Pay" }];
const PAY = STEPS.length - 1;

// Quick picks: up to 4 of these, only those within the live loan limits.
const QUICK_AMOUNTS = [1_00_000, 2_00_000, 3_00_000, 5_00_000, 10_00_000, 15_00_000, 25_00_000];
const fmt = (n: number) => n.toLocaleString("en-IN");

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (res: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

let razorpayLoader: Promise<boolean> | null = null;
function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!razorpayLoader) {
    razorpayLoader = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => {
        razorpayLoader = null;
        resolve(false);
      };
      document.body.appendChild(s);
    });
  }
  return razorpayLoader;
}

/** Limits the date picker to ages 21–60. Set on focus (in the browser), not during render. */
function setDobRange(e: React.FocusEvent<HTMLInputElement>) {
  const t = new Date();
  const iso = (years: number, days = 0) => new Date(t.getFullYear() - years, t.getMonth(), t.getDate() + days).toISOString().slice(0, 10);
  e.currentTarget.max = iso(21);
  e.currentTarget.min = iso(61, 1);
}
/** "₹399.00": always 2 decimals, for the fee breakdown. */
const paise = (n: number) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 9);
  return d ? fmt(+d) : "";
};

export type ApplyPrefill = { amount?: string; purpose?: string };
export type VerifiedCustomer = { phone: string; name: string | null };

/**
 * `prefill` comes from the homepage quick-start (/apply?amount=…&purpose=…); valid values skip the loan step.
 * `verified` is the logged-in customer, whose mobile is already OTP-verified.
 * `draft` is what that customer filled in on an earlier visit: the form reopens at the first unfinished step.
 */
export function ApplyForm({
  prefill = {},
  verified,
  draft,
}: {
  prefill?: ApplyPrefill;
  verified?: VerifiedCustomer | null;
  draft?: Draft | null;
}) {
  const site = useSite();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const purposeOk = !!prefill.purpose && (PURPOSES as readonly string[]).includes(prefill.purpose);
  const loanPrefilled = !!prefill.amount && purposeOk && !checkStep(0, prefill, site);
  // Saved answers, with a fresh homepage quick-start (amount + purpose) taking precedence over the saved loan step.
  const saved: Draft = { ...draft, ...(loanPrefilled ? { amount: prefill.amount, purpose: prefill.purpose } : {}) };
  const afterMobile = resumeStep({ ...saved, name: verified?.name ?? "Applicant" }, site) + 1;
  const [step, setStep] = useState(() => (verified?.name ? afterMobile : 0));
  const [amount, setAmount] = useState(() => money(saved.amount ?? ""));
  const [income, setIncome] = useState(() => money(saved.income ?? ""));
  const [verifiedPhone, setVerifiedPhone] = useState(verified?.phone ?? "");
  const [otpSent, setOtpSent] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [devOrder, setDevOrder] = useState<{ orderId: string; phone: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const resend = useCountdown();
  // Fee for the amount entered (slab + GST). The server recomputes it from the submitted amount.
  const fee = feeFor(Number(amount.replace(/\D/g, "")), site);
  const feeTotal = rupees(fee.total);
  // Shown in the payment summary; captured when the applicant moves to the pay step.
  const [summary, setSummary] = useState({ purpose: saved.purpose ?? "", employment: saved.employment ?? "" });

  const data = () => {
    const f = new FormData(formRef.current!);
    return { ...Object.fromEntries(f), consent: f.get("consent") === "on" } as Record<string, unknown>;
  };

  function goTo(n: number) {
    setError("");
    setStep(n);
    formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function changeNumber() {
    setVerifiedPhone("");
    setOtpSent(false);
    setDevCode(undefined);
    setError("");
    goTo(0);
  }

  function sendCode() {
    const err = checkLead(data());
    if (err) return setError(err);
    setError("");
    startTransition(async () => {
      const phone = String(data().phone);
      const res = await requestOtp(phone);
      if (!res.ok) return setError(res.error);
      setOtpSent(true);
      setSentTo(phone);
      setDevCode(res.devCode);
      resend.start(30);
    });
  }

  function verifyMobile() {
    const raw = data();
    const err = checkLead(raw);
    if (err) return setError(err);
    const code = String(raw.otp ?? "");
    if (!verifiedPhone && !/^\d{6}$/.test(code)) return setError("Please enter the 6-digit OTP sent to your mobile.");
    setError("");
    startTransition(async () => {
      const res = await verifyApplicant(raw, code);
      if (!res.ok) return setError(res.error);
      // A returning customer with saved answers: reload so the form opens filled in, at their next step.
      if (res.hasDraft) return window.location.reload();
      setVerifiedPhone(String(raw.phone));
      setOtpSent(false);
      setDevCode(undefined);
      goTo(afterMobile);
    });
  }

  function finalizePayment(orderId: string, paymentId?: string, signature?: string) {
    const raw = data();
    setError("");
    startTransition(async () => {
      const res = await completeApplicationPayment(raw, { orderId, paymentId, signature });
      if (res.ok) {
        setDevOrder(null);
        router.push(`/dashboard?new=${res.ref}`);
        router.refresh();
      } else {
        setDevOrder(null);
        setError(res.error);
        if (res.error.includes("dashboard")) setTimeout(() => router.push("/dashboard"), 2500);
      }
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = data();
    if (step === 0) {
      if (verifiedPhone) return verifyMobile(); // already verified: just saves the name
      return otpSent ? verifyMobile() : sendCode();
    }
    if (step < PAY) {
      const err = checkStep(step - 1, raw, site);
      if (err) return setError(err);
      if (step + 1 === PAY) setSummary({ purpose: String(raw.purpose ?? ""), employment: String(raw.employment ?? "") });
      void saveApplicationDraft(raw); // keep progress, so they can log in later and continue from the next step
      return goTo(step + 1);
    }

    const err = checkStep(3, raw, site);
    if (err) return setError(err);

    setError("");
    startTransition(async () => {
      // The mobile was verified in step 0, so the server finds it in the session and needs no OTP here.
      const res = await startApplicationPayment(raw, "");
      if (!res.ok) {
        setError(res.error);
        if (res.error.includes("dashboard")) setTimeout(() => router.push("/dashboard"), 2500);
        return;
      }

      if (res.mode === "dev") {
        setDevOrder({ orderId: res.orderId, phone: res.prefill.phone });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError("Could not load Razorpay checkout. Please disable any ad-blocker and try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: res.keyId!,
        amount: res.amountPaise,
        currency: "INR",
        name: site.brand,
        description: `Refundable Processing Fee (incl. ${site.feeGst}% GST)`,
        order_id: res.orderId,
        prefill: {
          name: res.prefill.name,
          email: res.prefill.email,
          contact: `+91${res.prefill.phone}`,
        },
        theme: { color: "#0f4c8a" },
        handler: (response) => {
          finalizePayment(
            response.razorpay_order_id,
            response.razorpay_payment_id,
            response.razorpay_signature,
          );
        },
        modal: {
          ondismiss: () => {
            setError(`Payment was cancelled. Pay ${feeTotal} to submit your application.`);
          },
        },
      });
      rzp.open();
    });
  }

  return (
    <>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="apply-title"
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_32px_-16px_rgb(19_35_58/0.25)]"
      >
        {/* Progress */}
        <div className="border-b border-line px-5 py-4 sm:px-7">
          <div className="flex items-center justify-between">
            <h2 id="apply-title" className="text-[16px] font-bold sm:text-[18px]">
              {step === 0 ? (otpSent ? "Enter OTP" : "Verify your mobile number") : step === PAY ? `Pay ${feeTotal} & submit` : "Personal loan application"}
            </h2>
            <span className="shrink-0 text-[13px] whitespace-nowrap text-muted">Step {step + 1} of {STEPS.length}</span>
          </div>
          <ol className="mt-4 grid grid-cols-5 gap-2" aria-label="Application progress">
            {STEPS.map((s, i) => (
              <li key={s.t} aria-current={i === step ? "step" : undefined}>
                <span className={`block h-1.5 rounded-full transition-colors ${i <= step ? "bg-brand-600" : "bg-line"}`} />
                <span className={`mt-2 hidden text-[12.5px] sm:block ${i === step ? "font-semibold text-brand-700" : i < step ? "text-ink" : "text-muted"}`}>
                  {i < step && <Check className="mr-1 inline size-3.5 text-ok" strokeWidth={3} />}
                  {s.t}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="px-5 pt-5 pb-6 sm:px-7">
          {/* All steps stay in the DOM so FormData always has every value */}
          <fieldset hidden={step !== 0} className="space-y-4">
            <legend className="sr-only">Name and mobile number</legend>
            {/* Slide 1: name + mobile. Stays in the DOM (hidden) on the OTP slide so FormData keeps both values. */}
            <div hidden={otpSent} className="space-y-4">
              <div>
                <label htmlFor="name" className="label">Full name <span className="font-normal text-muted">(as on PAN)</span></label>
                <input id="name" name="name" autoComplete="name" defaultValue={verified?.name ?? ""} className="field" />
              </div>
              <div>
                <PhoneField key={verifiedPhone ? "verified" : "new"} defaultValue={verifiedPhone} readOnly={!!verifiedPhone} />
                {verifiedPhone && (
                  <button type="button" className="mt-1.5 text-[13px] font-semibold text-brand-600 hover:underline" onClick={changeNumber}>
                    Change number
                  </button>
                )}
              </div>
            </div>

            {/* Slide 2: OTP */}
            {otpSent && (
              <div>
                <p className="text-[14.5px] text-muted">
                  We sent a 6-digit code to <b className="text-ink">+91 {sentTo}</b>.{" "}
                  <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={changeNumber}>Edit</button>
                </p>
                <div className="mt-4">
                  <OtpField autoFocus />
                </div>
                <div className="mt-2 flex justify-end text-[13px] text-muted">
                  <button type="button" disabled={resend.left > 0 || pending} onClick={sendCode} className="font-semibold text-brand-600 disabled:font-normal disabled:text-muted">
                    {resend.left > 0 ? `Resend in ${resend.left}s` : "Resend OTP"}
                  </button>
                </div>
                <DevOtp code={devCode} />
              </div>
            )}
            <p className="text-[12.5px] leading-relaxed text-muted">
              By continuing, you agree that {site.brand} and its partner lenders may contact you by call, SMS or WhatsApp
              about loan offers, as per our <Link href="/privacy-policy" className="link">Privacy Policy</Link>.
            </p>
          </fieldset>

          <fieldset hidden={step !== 1} className="space-y-4">
            <legend className="sr-only">Loan details</legend>
            <div>
              <label htmlFor="amount" className="label">How much do you need?</label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 text-muted">₹</span>
                <input
                  id="amount"
                  name="amount"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="3,00,000"
                  className="field pl-8 text-[17px] font-medium tabular-nums"
                  value={amount}
                  onChange={(e) => setAmount(money(e.target.value))}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.filter((a) => a >= site.minAmount && a <= site.maxAmount).slice(-4).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAmount(fmt(a))}
                    className={`rounded-full border px-3 py-1 text-[12.5px] transition-colors ${amount === fmt(a) ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line text-muted hover:border-ink/25 hover:text-ink"}`}
                  >
                    ₹{a / 1e5} lakh
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[12.5px] text-muted">Up to ₹{fmt(site.maxAmount)}</p>
            </div>
            <div>
              <label htmlFor="purpose" className="label">What is the loan for?</label>
              <select id="purpose" name="purpose" defaultValue={saved.purpose ?? ""} className="field">
                <option value="" disabled>Select purpose</option>
                {PURPOSES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
          </fieldset>

          <fieldset hidden={step !== 2} className="space-y-4">
            <legend className="sr-only">Personal details</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="dob" className="label">Date of birth</label>
                <input id="dob" name="dob" type="date" autoComplete="bday" defaultValue={saved.dob} className="field" onFocus={setDobRange} />
              </div>
              <div>
                <label htmlFor="pan" className="label">PAN</label>
                <input
                  id="pan"
                  defaultValue={saved.pan}
                  name="pan"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="ABCDE1234F"
                  className="field uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
                  onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                />
              </div>
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" name="email" type="email" autoComplete="email" defaultValue={saved.email} placeholder="you@example.com" className="field" />
            </div>
          </fieldset>

          <fieldset hidden={step !== 3} className="space-y-4">
            <legend className="sr-only">Work and income</legend>
            <div>
              <span className="label" id="employment-label">Employment type</span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-labelledby="employment-label">
                {EMPLOYMENT.map((o) => (
                  <label key={o} className="cursor-pointer">
                    <input type="radio" name="employment" value={o} defaultChecked={saved.employment === o} className="peer sr-only" />
                    <span className="flex h-12 items-center justify-center rounded-(--radius-ui) border border-line px-2 text-center text-[13px] leading-tight transition-colors peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:font-medium peer-checked:text-brand-700 peer-focus-visible:ring-3 peer-focus-visible:ring-brand-600/20 hover:border-ink/25">
                      {o}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="employer" className="label">Company / business name</label>
                <input id="employer" name="employer" autoComplete="organization" defaultValue={saved.employer} className="field" />
              </div>
              <div>
                <label htmlFor="income" className="label">Monthly income <span className="font-normal text-muted">(in hand)</span></label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 text-muted">₹</span>
                  <input
                    id="income"
                    name="income"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="45,000"
                    className="field pl-8 tabular-nums"
                    value={income}
                    onChange={(e) => setIncome(money(e.target.value))}
                  />
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="city" className="label">City</label>
                <input id="city" name="city" autoComplete="address-level2" defaultValue={saved.city} className="field" />
              </div>
              <div>
                <label htmlFor="pincode" className="label">Pincode</label>
                <input
                  id="pincode"
                  defaultValue={saved.pincode}
                  name="pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  className="field tabular-nums"
                  onInput={(e) => (e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
            </div>
          </fieldset>

          <fieldset hidden={step !== PAY} className="space-y-3.5">
            <legend className="sr-only">Pay processing fee</legend>

            {/* Fee card: what they applied for, then the fee breakdown */}
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-line bg-paper/70 px-4 py-2.5 text-[13px] text-muted">
                <span className="font-heading text-[15px] font-bold text-ink tabular-nums">{amount ? `₹${amount}` : "—"}</span>
                {summary.purpose && <><span aria-hidden>·</span>{summary.purpose}</>}
                {summary.employment && <><span aria-hidden>·</span>{summary.employment}</>}
                {verifiedPhone && (
                  <span className="ml-auto flex items-center gap-1"><Check className="size-3.5 text-ok" strokeWidth={3} />+91 {verifiedPhone}</span>
                )}
              </div>
              <div className="px-4 pt-3 pb-3.5">
                <h3 className="text-[14.5px] font-bold text-ink">One-Time Processing Fee</h3>
                <dl className="mt-1.5 text-[13.5px] tabular-nums">
                  <div className="flex justify-between py-1.5">
                    <dt className="text-muted">
                      Processing fee{" "}
                      <span className="text-[12px]">
                        (loan {fee.base === site.feeBelow ? "below" : "of"} {rupees(site.feeSlab)}{fee.base === site.feeBelow ? "" : " or more"})
                      </span>
                    </dt>
                    <dd className="font-semibold text-ink">{paise(fee.base)}</dd>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-ink/20 pt-1 pb-2.5">
                    <dt className="text-muted">GST ({site.feeGst}%)</dt>
                    <dd className="font-semibold text-ink">{paise(fee.gst)}</dd>
                  </div>
                  <div className="flex items-center justify-between pt-2.5">
                    <dt className="font-bold text-ink">Total <span className="font-medium text-muted">(incl. GST)</span></dt>
                    <dd className="font-heading text-[20px] font-bold text-brand-600">{paise(fee.total)}</dd>
                  </div>
                </dl>
              </div>
              <p className="flex items-center gap-2 border-t border-green-200 bg-green-50/80 px-4 py-2.5 text-[12.5px] text-green-900">
                <Shield className="size-4 shrink-0 text-ok" />
                <span><b>No hidden charges.</b></span>
              </p>
            </div>

            <label className="flex gap-2.5 text-[12px] leading-relaxed text-muted">
              <input type="checkbox" name="consent" className="mt-[3px] size-4 shrink-0 accent-brand-600" />
              <span>
                I agree to pay this refundable fee (not refunded for fake, incomplete or unapproved applications), allow {site.brand} and
                its lenders to contact me about my loan, and accept the <Link href="/terms" className="link">Terms</Link> and{" "}
                <Link href="/privacy-policy" className="link">Privacy Policy</Link>.
              </span>
            </label>
          </fieldset>

          <FormError>{error}</FormError>

          <div className="mt-5 flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => goTo(step - 1)} className="btn-outline px-5">Back</button>
            )}
            <button type="submit" disabled={pending} className="btn flex-1">
              {pending
                ? "Please wait…"
                : step === 0
                  ? verifiedPhone
                    ? <>Continue <ArrowRight className="size-4" /></>
                    : otpSent
                      ? "Verify OTP & continue"
                      : <>Get OTP <ArrowRight className="size-4" /></>
                  : step < PAY
                    ? <>Continue <ArrowRight className="size-4" /></>
                    : <><Lock className="size-4" /> Pay {feeTotal} securely <ArrowRight className="size-4" /></>}
            </button>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[12.5px] text-muted">
            <Lock className="size-3.5 shrink-0" /> Payments secured by Razorpay · Your data is protected with 256-bit SSL encryption.
          </p>
        </div>
      </form>

      {devOrder && (
        <div role="dialog" aria-modal="true" aria-labelledby="dev-pay-title" className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <p className="text-[12px] font-semibold tracking-wider text-brand-600 uppercase">Development Test Checkout</p>
                <h3 id="dev-pay-title" className="mt-0.5 text-[18px] font-bold text-ink">{site.brand} Processing Fee</h3>
              </div>
              <span className="font-heading text-[22px] font-bold text-brand-700 tabular-nums">{feeTotal}</span>
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
              Razorpay is not connected, so this simulated checkout lets you test the full payment and refund flow. No money is taken.
            </p>
            <div className="mt-4 rounded-xl bg-paper p-3 text-[12.5px] text-ink/80">
              <p><b>Order ID:</b> <span className="font-mono">{devOrder.orderId}</span></p>
              <p className="mt-1"><b>Mobile:</b> +91 {devOrder.phone}</p>
            </div>
            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setDevOrder(null);
                  setError(`Payment was cancelled. Pay ${feeTotal} to submit your application.`);
                }}
                className="btn-outline flex-1"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => finalizePayment(devOrder.orderId)}
                className="btn flex-1"
              >
                {pending ? "Confirming…" : `Simulate ${feeTotal} Paid`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
