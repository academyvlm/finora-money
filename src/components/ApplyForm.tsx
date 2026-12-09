"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { completeApplicationPayment, requestOtp, saveApplicationDraft, startApplicationPayment, verifyApplicant } from "@/app/actions";
import { feeFor, rupees } from "@/lib/fee";
import {
  EMPLOYMENT,
  EXPERIENCE,
  FAMILY_RELATIONS,
  GENDERS,
  OTHER_RELATIONS,
  PURPOSES,
  SALARY_MODES,
  checkLead,
  checkStep,
  resumeStep,
  type Draft,
} from "@/lib/forms";
import { inr, telHref } from "@/lib/format";
import { CIBIL_BANDS, OFFER_RATE, chosenAmount, planFor, type OfferInput } from "@/lib/offer";
import { DevOtp, OtpField, PhoneField } from "./fields";
import { ArrowLeft, ArrowRight, Banknote, Briefcase, Camera, Check, Headset, Landmark, Lock, Phone, Shield, Smartphone, Sparkles, Store, User, Users } from "./icons";
import { OfferStep } from "./OfferStep";
import { PaymentSuccess } from "./PaymentSuccess";
import { SelfieCapture } from "./SelfieCapture";
import { useCountdown } from "./useCountdown";
import { useSite } from "./SiteProvider";

// Step 0 (name + mobile + OTP) comes first so every verified number is saved as a lead.
// Steps 1–7 are validated by checkStep(step - 1) (see APPLY_STEPS in lib/forms).
const STEPS = ["Mobile", "Basic", "Work", "Photo", "References", "Offer", "Bank", "Pay"];
const [MOBILE, BASIC, WORK, PHOTO, REFS, OFFER, BANK, PAY] = STEPS.map((_, i) => i);
// Icon + one-line description for each step, shown in the progress list.
const META = [
  { icon: Smartphone, d: "Verify with OTP" },
  { icon: User, d: "As per your PAN card" },
  { icon: Banknote, d: "Income, amount & CIBIL" },
  { icon: Camera, d: "Quick selfie" },
  { icon: Users, d: "Two contacts" },
  { icon: Sparkles, d: "Amount & EMI plans" },
  { icon: Landmark, d: "Where we send money" },
  { icon: Lock, d: "Refundable fee" },
];
// Step names for the progress list (one line each).
const SHORT = ["Mobile", "Basic details", "Work & loan", "Live photo", "References", "Loan offer", "Bank account", "Pay & submit"];
const SUBTITLES: Record<number, string> = {
  [BASIC]: "Enter these exactly as printed on your PAN card.",
  [WORK]: "Tell us about your income and the loan you need.",
  [PHOTO]: "A quick selfie to confirm it's really you.",
  [REFS]: "Two people who know you. Both are required.",
  [OFFER]: "Pick the repayment plan that suits you.",
  [BANK]: "Your loan is credited to this account.",
  [PAY]: "Refunded in full once your loan is approved.",
};
const TITLES: Record<number, string> = {
  [BASIC]: "Basic details",
  [WORK]: "Work & loan details",
  [PHOTO]: "Live photo verification",
  [REFS]: "Add two references",
  [OFFER]: "Your loan offer",
  [BANK]: "Bank account for disbursal",
};

// Quick picks: up to 4 of these, only those within the live loan limits.
const QUICK_AMOUNTS = [1_00_000, 2_00_000, 3_00_000, 5_00_000, 10_00_000, 15_00_000, 25_00_000];
const fmt = (n: number) => n.toLocaleString("en-IN");
const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;

// Bank from the first 4 letters of the IFSC, so most applicants don't have to type it.
const BANKS: Record<string, string> = {
  SBIN: "State Bank of India", HDFC: "HDFC Bank", ICIC: "ICICI Bank", UTIB: "Axis Bank", KKBK: "Kotak Mahindra Bank",
  PUNB: "Punjab National Bank", BARB: "Bank of Baroda", CNRB: "Canara Bank", UBIN: "Union Bank of India", BKID: "Bank of India",
  IDIB: "Indian Bank", YESB: "Yes Bank", INDB: "IndusInd Bank", IDFB: "IDFC FIRST Bank", MAHB: "Bank of Maharashtra",
  IOBA: "Indian Overseas Bank", UCBA: "UCO Bank", CBIN: "Central Bank of India", FDRL: "Federal Bank", AUBL: "AU Small Finance Bank",
  PYTM: "Paytm Payments Bank", AIRP: "Airtel Payments Bank", IPOS: "India Post Payments Bank", RATN: "RBL Bank", BDBL: "Bandhan Bank",
  PSIB: "Punjab & Sind Bank", SIBL: "South Indian Bank", KARB: "Karnataka Bank", KVBL: "Karur Vysya Bank", TMBL: "Tamilnad Mercantile Bank",
  CIUB: "City Union Bank", JAKA: "Jammu & Kashmir Bank", DBSS: "DBS Bank India", ESFB: "Equitas Small Finance Bank", UJVN: "Ujjivan Small Finance Bank",
};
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

/** A row of radio "chips" (e.g. Male / Female / Other). */
function Chips({ name, label, options, value, defaultValue, onChange, grid = "grid-cols-3" }: {
  name: string;
  label: string;
  options: readonly string[];
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  grid?: string;
}) {
  return (
    <div>
      <span className="label" id={`${name}-label`}>{label}</span>
      <div className={`mt-2 grid gap-2 ${grid}`} role="radiogroup" aria-labelledby={`${name}-label`}>
        {options.map((o) => (
          <label key={o} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={o}
              {...(value !== undefined ? { checked: value === o, onChange: () => onChange?.(o) } : { defaultChecked: defaultValue === o })}
              className="peer sr-only"
            />
            <span className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-2 py-1.5 text-center text-[13.5px] leading-tight transition-all peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:font-semibold peer-checked:text-brand-700 peer-checked:shadow-[inset_0_0_0_1px_var(--color-brand-600)] peer-focus-visible:ring-3 peer-focus-visible:ring-brand-600/20 hover:border-ink/25">
              {o}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

function MoneyField({ id, label, value, onChange, placeholder, hint }: {
  id: string;
  label: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 text-muted">₹</span>
        <input id={id} name={id} inputMode="numeric" autoComplete="off" placeholder={placeholder} className="field pl-8 tabular-nums" value={value} onChange={(e) => onChange(money(e.target.value))} />
      </div>
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

/**
 * The loan application, one step at a time: mobile + OTP → basic details → work & loan → live photo → two references →
 * offer (12/24/36 months) → bank account → processing fee. Every step is saved, so a returning customer continues where they stopped.
 *
 * `prefill` comes from the homepage quick-start (/apply?amount=…&purpose=…).
 * `verified` is the logged-in customer, whose mobile is already OTP-verified.
 * `draft` is what that customer filled in on an earlier visit; `hasSelfie` whether their live photo is already saved.
 */
export function ApplyForm({
  prefill = {},
  verified,
  draft,
  hasSelfie = false,
}: {
  prefill?: ApplyPrefill;
  verified?: VerifiedCustomer | null;
  draft?: Draft | null;
  hasSelfie?: boolean;
}) {
  const site = useSite();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const purposeOk = !!prefill.purpose && (PURPOSES as readonly string[]).includes(prefill.purpose);
  // Saved answers, with a fresh homepage quick-start (amount + purpose) taking precedence.
  const saved: Draft = {
    ...draft,
    ...(prefill.amount && purposeOk ? { amount: prefill.amount.replace(/\D/g, ""), purpose: prefill.purpose } : {}),
  };
  const [fullName, setFullName] = useState(saved.name ?? verified?.name ?? "");
  const [selfie, setSelfie] = useState(hasSelfie);
  const afterMobile =
    resumeStep({ ...saved, name: saved.name ?? verified?.name ?? "", accNumber2: saved.accNumber, selfie: hasSelfie ? "1" : "" }, site) + 1;
  const [step, setStep] = useState(() => (verified?.name ? afterMobile : MOBILE));
  const [amount, setAmount] = useState(() => money(saved.amount ?? ""));
  const [income, setIncome] = useState(() => money(saved.income ?? ""));
  const [existingEmi, setExistingEmi] = useState(() => money(saved.existingEmi ?? ""));
  const [employment, setEmployment] = useState(saved.employment ?? "");
  const [cibil, setCibil] = useState(saved.cibil ?? "");
  const [tenure, setTenure] = useState(saved.tenure ?? "24");
  const [loanAmt, setLoanAmt] = useState(() => Number(saved.loanAmount) || 0); // 0 = the full limit
  const [ifsc, setIfsc] = useState(saved.ifsc ?? "");
  const [bankName, setBankName] = useState(saved.bankName ?? "");
  const [verifiedPhone, setVerifiedPhone] = useState(verified?.phone ?? "");
  const [otpSent, setOtpSent] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [devOrder, setDevOrder] = useState<{ orderId: string; phone: string } | null>(null);
  const [paidRef, setPaidRef] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const resend = useCountdown();

  // The offer is worked out from the work & loan step; the server recomputes it from the same values.
  const offerIn: OfferInput = { amount: num(amount), income: num(income), existingEmi: num(existingEmi), cibil };
  const offerKey = JSON.stringify(offerIn);
  const [scannedFor, setScannedFor] = useState(() => (step > OFFER ? offerKey : ""));
  const onScanned = () => setScannedFor(offerKey);
  const scanning = step === OFFER && scannedFor !== offerKey;
  // The plan they are taking: the amount picked on the offer screen (capped to the tenure's limit) and its EMI at 16%.
  const offer = planFor(chosenAmount(loanAmt, offerIn, Number(tenure), site.maxAmount), Number(tenure));
  // Fee for the offered amount (slab + GST). The server recomputes it.
  const fee = feeFor(offer.amount, site);
  const feeTotal = rupees(fee.total);
  const salaried = employment === "Salaried";

  const data = () => {
    const f = new FormData(formRef.current!);
    return { ...Object.fromEntries(f), consent: f.get("consent") === "on" } as Record<string, unknown>;
  };

  function goTo(n: number) {
    setError("");
    setStep(n);
    bodyRef.current?.scrollTo({ top: 0 }); // each step starts at its top
    formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  // The step body scrolls inside the fixed-height card: bring a new error message into view.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [error]);

  function changeNumber() {
    setVerifiedPhone("");
    setOtpSent(false);
    setDevCode(undefined);
    setError("");
    goTo(MOBILE);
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
      goTo(verified?.name ? afterMobile : BASIC);
    });
  }

  function finalizePayment(orderId: string, paymentId?: string, signature?: string) {
    const raw = data();
    setError("");
    startTransition(async () => {
      const res = await completeApplicationPayment(raw, { orderId, paymentId, signature });
      setDevOrder(null);
      if (res.ok) return setPaidRef(res.ref);
      setError(res.error);
      if (res.error.includes("dashboard")) setTimeout(() => router.push("/dashboard"), 2500);
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = data();
    if (step === MOBILE) {
      if (verifiedPhone) return verifyMobile(); // already verified: just saves the name
      return otpSent ? verifyMobile() : sendCode();
    }
    if (scanning) return;
    if (step < PAY) {
      const err = checkStep(step - 1, raw, site);
      if (err) return setError(err);
      void saveApplicationDraft(raw); // keep progress, so they can log in later and continue from the next step
      return goTo(step + 1);
    }

    const err = checkStep(PAY - 1, raw, site);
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
          finalizePayment(response.razorpay_order_id, response.razorpay_payment_id, response.razorpay_signature);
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

  const title =
    step === MOBILE ? (otpSent ? "Enter OTP" : "Verify your mobile number") : step === PAY ? `Pay ${feeTotal} & submit` : TITLES[step];

  return (
    <>
      <div className="grid items-start gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[250px_1fr] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch">
        {/* Progress list (desktop). Finished steps can be clicked to go back and edit. */}
        <aside className="hidden lg:flex lg:min-h-0 lg:flex-col lg:gap-3">
          <ol className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-white p-2" aria-label="Application progress">
            {STEPS.map((s, i) => {
              const M = META[i];
              const done = i < step;
              const canGo = done && i > MOBILE && !pending && !scanning;
              return (
                <li key={s}>
                  <button
                    type="button"
                    disabled={!canGo}
                    onClick={() => goTo(i)}
                    aria-current={i === step ? "step" : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors ${i === step ? "bg-brand-50" : canGo ? "hover:bg-paper" : ""}`}
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors ${
                        done ? "bg-ok text-white" : i === step ? "bg-brand-600 text-white shadow-[0_6px_14px_-6px_var(--color-brand-600)]" : "bg-paper text-muted ring-1 ring-line"
                      }`}
                    >
                      {done ? <Check className="size-4" strokeWidth={3} /> : <M.icon className="size-4" />}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13.5px] leading-tight ${i === step ? "font-bold text-brand-700" : done ? "font-medium text-ink" : "text-muted"}`}>
                        {SHORT[i]}
                      </span>
                      <span className="block truncate text-[11.5px] text-muted">{done && canGo ? "Edit" : M.d}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <a href={telHref(site.phone)} className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-white px-3.5 py-2.5 transition-colors hover:border-brand-600">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Headset className="size-4" /></span>
            <span className="min-w-0">
              <span className="block text-[12px] text-muted">Need help applying?</span>
              <span className="flex items-center gap-1 text-[13.5px] font-semibold text-brand-700"><Phone className="size-3.5" /> {site.phone}</span>
            </span>
          </a>
        </aside>

      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        aria-labelledby="apply-title"
        className={`flex scroll-mt-24 flex-col overflow-clip rounded-2xl border border-line bg-white shadow-[0_12px_32px_-16px_rgb(19_35_58/0.25)] ${
          // As tall as the step's fields (no empty space), centred beside the step list; long steps scroll inside.
          step === MOBILE ? "mx-auto w-full max-w-[440px] lg:self-center" : "lg:max-h-full lg:self-center"
        }`}
      >
        <div className="shrink-0 border-b border-line px-5 py-3.5 sm:px-6">
          {/* Progress bar (phones and tablets) */}
          <div className="mb-4 lg:hidden">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-semibold text-brand-700">Step {step + 1} of {STEPS.length}</span>
              {step < PAY && <span className="text-muted">Next: {step + 1 === PAY ? "Pay & submit" : TITLES[step + 1]}</span>}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-brand-600 transition-[width] duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
          </div>
          <div className={`flex items-center gap-3.5 ${step === MOBILE ? "flex-col gap-2.5 py-1 text-center" : ""}`}>
            {(() => {
              const M = META[step];
              return (
                <span key={step} className="anim-pop grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <M.icon className="size-5" />
                </span>
              );
            })()}
            <div className="min-w-0">
              <h2 id="apply-title" className="text-[17px] leading-tight font-bold sm:text-[18.5px]">{title}</h2>
              <p className="mt-0.5 text-[13px] text-muted">
                {SUBTITLES[step] ?? (otpSent ? `Sent to +91 ${sentTo}` : "Start with your name and mobile number.")}
              </p>
            </div>
          </div>
        </div>

        {/* Step body: scrolls inside the card when a step has more fields than fit */}
        <div ref={bodyRef} className="apply-body flex min-h-0 flex-1 flex-col overscroll-contain px-5 py-5 lg:overflow-y-auto sm:px-6">
          {/* Centred in the card when the step is short; margins collapse to 0 (and the body scrolls) when it is long. */}
          <div className="my-auto w-full">
          {/* All steps stay in the DOM so FormData always has every value */}
          <fieldset hidden={step !== MOBILE} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Name and mobile number</legend>
            <div hidden={otpSent} className="space-y-4">
              <div>
                <label htmlFor="lead-name" className="label">Full name</label>
                {/* No `name`: the value is submitted by the "name as per PAN" field in Basic details, which it fills in. */}
                <input id="lead-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="field" />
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

          {/* ── Basic details ── */}
          <fieldset hidden={step !== BASIC} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Basic details</legend>
            <div>
              <label htmlFor="name" className="label flex items-center justify-between">
                <span>Full name <span className="font-normal text-muted">(as per PAN card)</span></span>
                {fullName && verifiedPhone && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[11.5px] font-medium text-ok">
                    <Check className="size-3" strokeWidth={3} /> Auto-filled
                  </span>
                )}
              </label>
              <input id="name" name="name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="field" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pan" className="label">PAN number</label>
                <input
                  id="pan"
                  defaultValue={saved.pan}
                  name="pan"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="ABCPE1234F"
                  className="field font-medium uppercase tracking-[0.15em] placeholder:font-normal placeholder:tracking-wider"
                  onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                />
              </div>
              <div>
                <label htmlFor="dob" className="label">Date of birth</label>
                <input id="dob" name="dob" type="date" autoComplete="bday" defaultValue={saved.dob} className="field" onFocus={setDobRange} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Chips name="gender" label="Gender" options={GENDERS} defaultValue={saved.gender} />
              <div>
                <label htmlFor="email" className="label">Email address</label>
                <input id="email" name="email" type="email" autoComplete="email" defaultValue={saved.email} placeholder="you@example.com" className="field" />
              </div>
            </div>
          </fieldset>

          {/* ── Work & loan ── */}
          <fieldset hidden={step !== WORK} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Work and loan details</legend>
            <div>
              <span className="label" id="employment-label">You are</span>
              <div className="mt-2 grid grid-cols-2 gap-2.5" role="radiogroup" aria-labelledby="employment-label">
                {EMPLOYMENT.map((o) => {
                  const Icon = o === "Salaried" ? Briefcase : Store;
                  return (
                    <label key={o} className="cursor-pointer">
                      <input type="radio" name="employment" value={o} checked={employment === o} onChange={() => setEmployment(o)} className="peer sr-only" />
                      <span className="flex h-full items-center gap-3 rounded-xl border border-line p-3.5 transition-all peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:shadow-[inset_0_0_0_1px_var(--color-brand-600)] peer-focus-visible:ring-3 peer-focus-visible:ring-brand-600/20 hover:border-ink/25">
                        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${employment === o ? "bg-brand-600 text-white" : "bg-paper text-brand-600"}`}>
                          <Icon className="size-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14.5px] font-semibold">{o}</span>
                          <span className="block text-[12px] leading-snug text-muted">{o === "Salaried" ? "Monthly salary from a company" : "Own business or practice"}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {employment && (
              <div className="anim-fade-up space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="employer" className="label">{salaried ? "Company name" : "Business name"}</label>
                    <input id="employer" name="employer" autoComplete="organization" defaultValue={saved.employer} className="field" />
                  </div>
                  <MoneyField
                    id="income"
                    label={<>{salaried ? "Monthly salary" : "Monthly income"} <span className="font-normal text-muted">(in hand)</span></>}
                    value={income}
                    onChange={setIncome}
                    placeholder="45,000"
                  />
                </div>
                <Chips
                  name="experience"
                  label={salaried ? "Total work experience" : "Years in business"}
                  options={EXPERIENCE}
                  defaultValue={saved.experience}
                  grid="grid-cols-2 sm:grid-cols-4"
                />
                {salaried && <Chips name="salaryMode" label="Salary received by" options={SALARY_MODES} defaultValue={saved.salaryMode} />}
              </div>
            )}

            <div className="rounded-2xl bg-paper p-4 sm:p-5">
              <div className="flex items-end justify-between gap-3">
                <label htmlFor="amount" className="label">How much do you need?</label>
                <span className="text-[12px] text-muted">{inr(site.minAmount)} – {inr(site.maxAmount)}</span>
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-4 mt-[3px] -translate-y-1/2 font-heading text-[22px] font-bold text-muted">₹</span>
                <input
                  id="amount"
                  name="amount"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="3,00,000"
                  className="field h-14 pl-10 font-heading text-[24px] font-bold tabular-nums"
                  value={amount}
                  onChange={(e) => setAmount(money(e.target.value))}
                />
              </div>
              {(() => {
                const v = Math.min(Math.max(num(amount), site.minAmount), site.maxAmount);
                const pct = ((v - site.minAmount) / (site.maxAmount - site.minAmount)) * 100;
                return (
                  <input
                    type="range"
                    aria-label="Loan amount"
                    min={site.minAmount}
                    max={site.maxAmount}
                    step={site.maxAmount - site.minAmount > 10_00_000 ? 25_000 : 10_000}
                    value={v}
                    onChange={(e) => setAmount(fmt(+e.target.value))}
                    className="mt-4"
                    style={{ background: `linear-gradient(to right, var(--color-brand-600) ${pct}%, var(--color-line) ${pct}%)` }}
                  />
                );
              })()}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.filter((a) => a >= site.minAmount && a <= site.maxAmount).slice(-4).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setAmount(fmt(a))}
                    className={`rounded-full border px-3 py-1 text-[12.5px] font-medium transition-colors ${amount === fmt(a) ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-muted hover:border-ink/25 hover:text-ink"}`}
                  >
                    ₹{a / 1e5} lakh
                  </button>
                ))}
              </div>
            </div>

            <Chips name="purpose" label="What is it for?" options={PURPOSES} defaultValue={saved.purpose} grid="grid-cols-2 sm:grid-cols-4" />
            <Chips
              name="cibil"
              label="Your CIBIL score"
              options={CIBIL_BANDS.map((b) => b.v)}
              value={cibil}
              onChange={setCibil}
              grid="grid-cols-2 sm:grid-cols-3"
            />
            <MoneyField
              id="existingEmi"
              label={<>Existing EMIs per month <span className="font-normal text-muted">(leave blank if none)</span></>}
              value={existingEmi}
              onChange={setExistingEmi}
              placeholder="0"
              hint="Total of other loan and credit card EMIs. It helps us offer an amount you can repay comfortably."
            />
          </fieldset>

          {/* ── Live photo ── */}
          <fieldset hidden={step !== PHOTO} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Live photo verification</legend>
            <input type="hidden" name="selfie" value={selfie ? "1" : ""} />
            {step === PHOTO && <SelfieCapture done={selfie} onDone={() => { setSelfie(true); setError(""); }} />}
          </fieldset>

          {/* ── References ── */}
          <fieldset hidden={step !== REFS} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">References</legend>
            <p className="text-[13px] text-muted">They are only contacted if we can&apos;t reach you.</p>
            {[1, 2].map((i) => (
              <div key={i} className="rounded-xl border border-line p-4">
                <p className="mb-3 flex items-center gap-2 text-[14px] font-bold">
                  <span className="grid size-6 place-items-center rounded-full bg-brand-600 text-[12px] text-white">{i}</span>
                  {i === 1 ? "Family member" : "Friend or relative"}
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`ref${i}Name`} className="label">Full name</label>
                    <input id={`ref${i}Name`} name={`ref${i}Name`} autoComplete="off" defaultValue={saved[`ref${i}Name` as keyof Draft]} className="field" />
                  </div>
                  <div>
                    <label htmlFor={`ref${i}Relation`} className="label">Relation</label>
                    <select id={`ref${i}Relation`} name={`ref${i}Relation`} defaultValue={saved[`ref${i}Relation` as keyof Draft] ?? ""} className="field">
                      <option value="" disabled>Select</option>
                      {(i === 1 ? FAMILY_RELATIONS : OTHER_RELATIONS).map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-3.5">
                  <PhoneField id={`ref${i}Phone`} name={`ref${i}Phone`} label="Mobile number" autoComplete="off" defaultValue={saved[`ref${i}Phone` as keyof Draft]} />
                </div>
              </div>
            ))}
          </fieldset>

          {/* ── Offer ── */}
          <fieldset hidden={step !== OFFER} className="anim-fade-up">
            <legend className="sr-only">Loan offer</legend>
            <input type="hidden" name="tenure" value={tenure} />
            <input type="hidden" name="loanAmount" value={offer.amount || ""} />
            {step === OFFER && (
              <OfferStep
                input={offerIn}
                minAmount={site.minAmount}
                maxAmount={site.maxAmount}
                firstName={fullName.trim().split(" ")[0] ?? ""}
                scan={scanning}
                onScanned={onScanned}
                tenure={tenure}
                onTenure={(t) => { setTenure(t); setError(""); }}
                amount={offer.amount}
                onAmount={(a) => { setLoanAmt(a); setError(""); }}
              />
            )}
          </fieldset>

          {/* ── Bank ── */}
          <fieldset hidden={step !== BANK} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Bank account</legend>
            <p className="rounded-(--radius-ui) bg-brand-50 px-3 py-2 text-[12.5px] text-brand-900">
              Your loan of <b>{inr(offer.amount)}</b> will be credited to this account. It must be in your own name.
            </p>
            <div>
              <label htmlFor="accHolder" className="label">Account holder name</label>
              <input id="accHolder" name="accHolder" autoComplete="off" defaultValue={saved.accHolder ?? ""} placeholder={fullName} className="field" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="accNumber" className="label">Account number</label>
                <input
                  id="accNumber"
                  name="accNumber"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={18}
                  defaultValue={saved.accNumber}
                  className="field tracking-wider tabular-nums"
                  onInput={(e) => (e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 18))}
                />
              </div>
              <div>
                <label htmlFor="accNumber2" className="label">Re-enter account number</label>
                <input
                  id="accNumber2"
                  name="accNumber2"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={18}
                  defaultValue={saved.accNumber}
                  className="field tracking-wider tabular-nums"
                  onPaste={(e) => e.preventDefault()}
                  onInput={(e) => (e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 18))}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ifsc" className="label">IFSC code</label>
                <input
                  id="ifsc"
                  name="ifsc"
                  autoComplete="off"
                  maxLength={11}
                  placeholder="SBIN0001234"
                  value={ifsc}
                  onChange={(e) => {
                    const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
                    setIfsc(v);
                    const bank = BANKS[v.slice(0, 4)];
                    if (bank && (!bankName || Object.values(BANKS).includes(bankName))) setBankName(bank);
                  }}
                  className="field uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
                />
                <p className="mt-1 text-[12px] text-muted">Printed on your passbook or cheque book.</p>
              </div>
              <div>
                <label htmlFor="bankName" className="label">Bank name</label>
                <input id="bankName" name="bankName" autoComplete="off" value={bankName} onChange={(e) => setBankName(e.target.value)} className="field" />
              </div>
            </div>
          </fieldset>

          {/* ── Pay ── */}
          <fieldset hidden={step !== PAY} className="anim-fade-up space-y-3.5">
            <legend className="sr-only">Pay processing fee</legend>

            <div className="overflow-hidden rounded-xl border border-line">
              <dl className="grid grid-cols-3 divide-x divide-line border-b border-line bg-paper/70 text-center">
                {[
                  { k: "Loan offer", v: inr(offer.amount) },
                  { k: `EMI @ ${OFFER_RATE}%`, v: `${inr(offer.emi)}/mo` },
                  { k: "Tenure", v: `${offer.tenure} months` },
                ].map((i) => (
                  <div key={i.k} className="px-2 py-2.5">
                    <dt className="text-[11.5px] text-muted">{i.k}</dt>
                    <dd className="font-heading text-[14.5px] font-bold tabular-nums">{i.v}</dd>
                  </div>
                ))}
              </dl>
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
                <span><b>No hidden charges.</b> Credited to {bankName || "your bank"} {ifsc && `(${ifsc})`}{verifiedPhone && ` · +91 ${verifiedPhone}`}</span>
              </p>
            </div>

            <label className="flex gap-2.5 text-[12px] leading-relaxed text-muted">
              <input type="checkbox" name="consent" className="mt-[3px] size-4 shrink-0 accent-brand-600" />
              <span>
                I agree to pay this refundable fee (not refunded for fake, incomplete or unapproved applications), allow {site.brand} and
                its lenders to contact me and my references about my loan, and accept the <Link href="/terms" className="link">Terms</Link> and{" "}
                <Link href="/privacy-policy" className="link">Privacy Policy</Link>.
              </span>
            </label>
          </fieldset>

          {error && (
            <p ref={errorRef} role="alert" aria-live="polite" className="anim-fade-up mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13.5px] text-red-800">
              <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-red-600 text-[12px] font-bold text-white">!</span>
              {error}
            </p>
          )}
          </div>
        </div>

        {/* Actions: stick to the bottom of the screen on phones so Continue is always in reach */}
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-line bg-white/95 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:px-6 sm:py-3">
          <div className="flex gap-2.5">
            {step > MOBILE && !(step === BASIC && verifiedPhone) && (
              <button type="button" onClick={() => goTo(step - 1)} disabled={pending || scanning} aria-label="Back" className="btn-outline h-11 px-4">
                <ArrowLeft className="size-4" /><span className="max-sm:sr-only">Back</span>
              </button>
            )}
            <button type="submit" disabled={pending || scanning || (step === PHOTO && !selfie)} className="btn h-11 flex-1 text-[15px] shadow-[0_8px_20px_-10px_var(--color-brand-600)]">
              {pending ? (
                <><span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Please wait…</>
              ) : step === MOBILE ? (
                verifiedPhone ? <>Continue <ArrowRight className="size-4" /></> : otpSent ? "Verify OTP & continue" : <>Get OTP <ArrowRight className="size-4" /></>
              ) : scanning ? (
                "Calculating your offer…"
              ) : step === OFFER ? (
                <>Accept {inr(offer.amount)} <ArrowRight className="size-4" /></>
              ) : step === PHOTO && !selfie ? (
                "Take your photo to continue"
              ) : step < PAY ? (
                <>Continue <ArrowRight className="size-4" /></>
              ) : (
                <><Lock className="size-4" /> Pay {feeTotal} securely</>
              )}
            </button>
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted">
            <Shield className="size-3.5 shrink-0 text-ok" />
            {step === PAY ? "Payments secured by Razorpay · 256-bit SSL" : "Your details are encrypted and shared only with partner lenders"}
          </p>
        </div>
      </form>
      </div>

      {paidRef && (
        <PaymentSuccess appRef={paidRef} name={fullName} offerAmount={offer.amount} tenure={offer.tenure} emi={offer.emi} fee={feeTotal} />
      )}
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
