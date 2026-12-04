import type { InputHTMLAttributes, ReactNode } from "react";

const onlyDigits = (max: number) => (e: React.FormEvent<HTMLInputElement>) => {
  e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, max);
};

export function PhoneField({ id = "phone", label = "Mobile number", ...rest }: { id?: string; label?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 border-r border-line pr-2.5 text-muted">+91</span>
        <input
          id={id}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={10}
          placeholder="98765 43210"
          className="field pl-[3.6rem] tabular-nums read-only:bg-paper read-only:text-muted"
          onInput={onlyDigits(10)}
          {...rest}
        />
      </div>
    </div>
  );
}

export function OtpField({ id = "otp", ...rest }: { id?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">Enter the 6-digit OTP</label>
      <input
        id={id}
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="••••••"
        className="field text-center font-heading text-[22px] font-semibold tracking-[0.5em] tabular-nums placeholder:tracking-[0.5em]"
        onInput={onlyDigits(6)}
        {...rest}
      />
    </div>
  );
}

export function DevOtp({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <p className="mt-3 rounded-(--radius-ui) border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
      Test mode (SMS not connected): your OTP is <b className="tabular-nums">{code}</b>
    </p>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return (
    <p role="alert" aria-live="polite" className={`text-[13px] text-red-700 ${children ? "mt-3" : ""}`}>{children}</p>
  );
}

/** Honeypot: hidden from people, filled in by bots. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
      <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
}
