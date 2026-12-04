// Shared by browser forms and server actions, so both enforce the same rules. No server-only imports here.
import type { Loan } from "@/config/site";

export const PURPOSES = ["Wedding", "Medical", "Travel", "Home renovation", "Education", "Debt consolidation", "Business need", "Other"] as const;
export const EMPLOYMENT = ["Salaried", "Self-employed", "Business owner"] as const;
export const COMPLAINT_TYPES = [
  "Application status",
  "Staff behaviour",
  "Asked to pay a fee",
  "Data privacy",
  "Loan terms / lender",
  "Other",
] as const;

export const PHONE_RE = /^[6-9]\d{9}$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const PIN_RE = /^[1-9]\d{5}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Raw = Record<string, unknown>;
const str = (raw: Raw, k: string) => String(raw[k] ?? "").trim();
const digits = (raw: Raw, k: string) => str(raw, k).replace(/\D/g, "");
const oneOf = <T extends readonly string[]>(list: T, v: string): v is T[number] => (list as readonly string[]).includes(v);

export function ageOn(dob: string, today = new Date()) {
  const d = new Date(dob + "T00:00:00");
  let a = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) a--;
  return a;
}

/* ───────── Loan application (validated step by step in the browser, all at once on the server) ───────── */

export type Application = {
  amount: number;
  purpose: string;
  name: string;
  dob: string;
  pan: string;
  email: string;
  employment: string;
  employer: string;
  income: number;
  city: string;
  pincode: string;
  phone: string;
};

export const STEP_FIELDS = [
  ["amount", "purpose"],
  ["name", "dob", "pan", "email"],
  ["employment", "employer", "income", "city", "pincode"],
  ["phone", "consent"],
] as const;

const NAME_RE = /^[A-Za-z .'-]+$/;
const nameError = (name: string) =>
  name.length < 3 || name.length > 80 || !NAME_RE.test(name) ? "Please enter your full name as on PAN." : "";

/** First step of the application: name + mobile, verified by OTP before anything else (captures the lead). */
export function checkLead(raw: Raw): string {
  return nameError(str(raw, "name")) || (PHONE_RE.test(digits(raw, "phone")) ? "" : "Please enter a valid 10-digit mobile number.");
}

/** The live loan amount limits (from site settings), so browser and server agree. */
export type AmountLimits = Pick<Loan, "minAmount" | "maxAmount">;

/* ───────── Saved progress (drafts) ───────── */

/** Form fields kept between visits. Name and mobile live on the customer record; OTP and consent are never saved. */
export const DRAFT_FIELDS = ["amount", "purpose", "dob", "pan", "email", "employment", "employer", "income", "city", "pincode"] as const;
export type Draft = Partial<Record<(typeof DRAFT_FIELDS)[number], string>>;

export function cleanDraft(raw: Raw): Draft {
  const d: Draft = {};
  for (const k of DRAFT_FIELDS) {
    // Money fields are saved as plain digits ("500000"), not as typed ("5,00,000").
    const v = (k === "amount" || k === "income" ? digits(raw, k) : str(raw, k)).slice(0, 120);
    if (v) d[k] = v;
  }
  return d;
}

/** The first application step (checkStep index 0–2) that still needs input, or 3 when only payment is left. */
export function resumeStep(raw: Raw, limits: AmountLimits): number {
  for (let s = 0; s < 3; s++) if (checkStep(s, raw, limits)) return s;
  return 3;
}

/** Returns the first error for the given step (0-based), or "" if the step is valid. */
export function checkStep(step: number, raw: Raw, limits: AmountLimits): string {
  switch (step) {
    case 0: {
      const amount = Number(digits(raw, "amount"));
      if (!amount) return "Please enter the loan amount you need.";
      if (amount < limits.minAmount || amount > limits.maxAmount)
        return `Loan amount must be between ₹${limits.minAmount.toLocaleString("en-IN")} and ₹${limits.maxAmount.toLocaleString("en-IN")}.`;
      if (!oneOf(PURPOSES, str(raw, "purpose"))) return "Please choose what the loan is for.";
      return "";
    }
    case 1: {
      const nameErr = nameError(str(raw, "name"));
      if (nameErr) return nameErr;
      const dob = str(raw, "dob");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) return "Please enter your date of birth.";
      const age = ageOn(dob);
      if (age < 21 || age > 60) return "Applicants must be between 21 and 60 years old.";
      if (!PAN_RE.test(str(raw, "pan").toUpperCase())) return "Please enter a valid PAN (e.g. ABCDE1234F).";
      const email = str(raw, "email");
      if (!EMAIL_RE.test(email) || email.length > 120) return "Please enter a valid email address.";
      return "";
    }
    case 2: {
      if (!oneOf(EMPLOYMENT, str(raw, "employment"))) return "Please select your employment type.";
      const employer = str(raw, "employer");
      if (employer.length < 2 || employer.length > 100) return "Please enter your company or business name.";
      const income = Number(digits(raw, "income"));
      if (!income || income < 10_000 || income > 1_00_00_000) return "Please enter your monthly income (minimum ₹10,000).";
      const city = str(raw, "city");
      if (city.length < 2 || city.length > 60) return "Please enter your city.";
      if (!PIN_RE.test(digits(raw, "pincode"))) return "Please enter a valid 6-digit pincode.";
      return "";
    }
    case 3: {
      if (!PHONE_RE.test(digits(raw, "phone"))) return "Please enter a valid 10-digit mobile number.";
      if (!(raw.consent === true || raw.consent === "on")) return "Please accept the consent to continue.";
      return "";
    }
  }
  return "";
}

export function validateApplication(raw: Raw, limits: AmountLimits): { app?: Application; error?: string } {
  for (let s = 0; s < STEP_FIELDS.length; s++) {
    const error = checkStep(s, raw, limits);
    if (error) return { error };
  }
  return {
    app: {
      amount: Number(digits(raw, "amount")),
      purpose: str(raw, "purpose"),
      name: str(raw, "name").replace(/\s+/g, " "),
      dob: str(raw, "dob"),
      pan: str(raw, "pan").toUpperCase(),
      email: str(raw, "email").toLowerCase(),
      employment: str(raw, "employment"),
      employer: str(raw, "employer"),
      income: Number(digits(raw, "income")),
      city: str(raw, "city"),
      pincode: digits(raw, "pincode"),
      phone: digits(raw, "phone"),
    },
  };
}

/* ───────── Contact message ───────── */

export type Contact = { name: string; email: string; phone: string; subject: string; message: string };

export function validateContact(raw: Raw): { data?: Contact; error?: string } {
  const name = str(raw, "name");
  const email = str(raw, "email").toLowerCase();
  const phone = digits(raw, "phone");
  const subject = str(raw, "subject");
  const message = str(raw, "message");
  if (name.length < 2 || name.length > 80) return { error: "Please enter your name." };
  if (!EMAIL_RE.test(email) || email.length > 120) return { error: "Please enter a valid email address." };
  if (!PHONE_RE.test(phone)) return { error: "Please enter a valid 10-digit mobile number." };
  if (subject.length < 3 || subject.length > 120) return { error: "Please enter a subject." };
  if (message.length < 10 || message.length > 2000) return { error: "Please write a message of at least 10 characters." };
  return { data: { name, email, phone, subject, message } };
}

/* ───────── Complaint ───────── */

export type Complaint = { name: string; phone: string; email: string; appRef: string; type: string; details: string };

export function validateComplaint(raw: Raw): { data?: Complaint; error?: string } {
  const name = str(raw, "name");
  const phone = digits(raw, "phone");
  const email = str(raw, "email").toLowerCase();
  const appRef = str(raw, "appRef").toUpperCase();
  const type = str(raw, "type");
  const details = str(raw, "details");
  if (name.length < 2 || name.length > 80) return { error: "Please enter your name." };
  if (!PHONE_RE.test(phone)) return { error: "Please enter a valid 10-digit mobile number." };
  if (email && (!EMAIL_RE.test(email) || email.length > 120)) return { error: "Please enter a valid email address, or leave it blank." };
  if (appRef.length > 30) return { error: "Application reference looks too long." };
  if (!oneOf(COMPLAINT_TYPES, type)) return { error: "Please choose what your complaint is about." };
  if (details.length < 20 || details.length > 3000) return { error: "Please describe the issue in at least 20 characters." };
  return { data: { name, phone, email, appRef, type, details } };
}
