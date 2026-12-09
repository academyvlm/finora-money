// Shared by browser forms and server actions, so both enforce the same rules. No server-only imports here.
import type { Loan } from "@/config/site";
import { CIBIL_BANDS, OFFER_RATE, TENURES, chosenAmount, offerFor, planFor } from "./offer";

export const PURPOSES = ["Wedding", "Medical", "Travel", "Home renovation", "Education", "Debt consolidation", "Business need", "Other"] as const;
export const EMPLOYMENT = ["Salaried", "Self-employed"] as const;
export const GENDERS = ["Male", "Female", "Other"] as const;
export const EXPERIENCE = ["Less than 1 year", "1 – 2 years", "2 – 5 years", "More than 5 years"] as const;
export const SALARY_MODES = ["Bank transfer", "Cheque", "Cash"] as const;
export const FAMILY_RELATIONS = ["Father", "Mother", "Spouse", "Brother", "Sister", "Son", "Daughter", "Other relative"] as const;
export const OTHER_RELATIONS = ["Friend", "Colleague", "Relative", "Neighbour"] as const;
export const COMPLAINT_TYPES = [
  "Application status",
  "Staff behaviour",
  "Asked to pay a fee",
  "Data privacy",
  "Loan terms / lender",
  "Other",
] as const;

export const PHONE_RE = /^[6-9]\d{9}$/;
const PAN_RE = /^[A-Z]{3}P[A-Z]\d{4}[A-Z]$/; // 4th letter P = individual
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT_RE = /^\d{9,18}$/;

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

export type Reference = { name: string; relation: string; phone: string };

export type Application = {
  // Mobile (verified by OTP)
  phone: string;
  // Basic details
  name: string;
  pan: string;
  dob: string;
  gender: string;
  email: string;
  // Only on applications made before Dec 2026 (no longer asked).
  marital?: string;
  address?: string;
  city?: string;
  pincode?: string;
  residence?: string;
  // Work & loan
  employment: string;
  employer: string;
  income: number;
  experience: string;
  salaryMode: string;
  amount: number; // requested
  purpose: string;
  cibil: string;
  existingEmi: number;
  // References (two, compulsory)
  references: [Reference, Reference];
  // Offer accepted
  tenure: number;
  offerAmount: number;
  emi: number;
  rate: number;
  // Bank account for disbursal
  accHolder: string;
  accNumber: string;
  ifsc: string;
  bankName: string;
};

/** The form steps after mobile verification, in order. checkStep(i) validates step i. */
export const APPLY_STEPS = ["Basic details", "Work & loan", "Live photo", "References", "Your offer", "Bank account", "Fee & submit"] as const;
export const PAY_STEP = APPLY_STEPS.length - 1;

const NAME_RE = /^[A-Za-z .'-]+$/;
const nameError = (name: string, what = "your full name as on PAN") =>
  name.length < 3 || name.length > 80 || !NAME_RE.test(name) ? `Please enter ${what}.` : "";

/** First step of the application: name + mobile, verified by OTP before anything else (captures the lead). */
export function checkLead(raw: Raw): string {
  return nameError(str(raw, "name"), "your full name") || (PHONE_RE.test(digits(raw, "phone")) ? "" : "Please enter a valid 10-digit mobile number.");
}

/** The live loan amount limits (from site settings), so browser and server agree. */
export type AmountLimits = Pick<Loan, "minAmount" | "maxAmount">;

/* ───────── Saved progress (drafts) ───────── */

/** Form fields kept between visits. Mobile lives on the customer record; OTP and consent are never saved. */
export const DRAFT_FIELDS = [
  "name", "pan", "dob", "gender", "email",
  "employment", "employer", "income", "experience", "salaryMode", "amount", "purpose", "cibil", "existingEmi",
  "ref1Name", "ref1Relation", "ref1Phone", "ref2Name", "ref2Relation", "ref2Phone",
  "tenure", "loanAmount", "accHolder", "accNumber", "ifsc", "bankName",
] as const;
export type Draft = Partial<Record<(typeof DRAFT_FIELDS)[number] | "selfie" | "accNumber2", string>>;
const MONEY_FIELDS = new Set(["amount", "income", "existingEmi", "loanAmount"]);

export function cleanDraft(raw: Raw): Draft {
  const d: Draft = {};
  for (const k of DRAFT_FIELDS) {
    // Money fields are saved as plain digits ("500000"), not as typed ("5,00,000").
    const v = (MONEY_FIELDS.has(k) ? digits(raw, k) : str(raw, k)).slice(0, 160);
    if (v) d[k] = v;
  }
  return d;
}

/** The first application step (index into APPLY_STEPS) that still needs input; PAY_STEP when only payment is left. */
export function resumeStep(raw: Raw, limits: AmountLimits): number {
  for (let s = 0; s < PAY_STEP; s++) if (checkStep(s, raw, limits)) return s;
  return PAY_STEP;
}

export const offerInput = (raw: Raw) => ({
  amount: Number(digits(raw, "amount")),
  income: Number(digits(raw, "income")),
  existingEmi: Number(digits(raw, "existingEmi")) || 0,
  cibil: str(raw, "cibil"),
});

/** Loan amount + purpose (also used by the homepage quick-start). */
export function checkLoanAmount(raw: Raw, limits: AmountLimits): string {
  const amount = Number(digits(raw, "amount"));
  if (!amount) return "Please enter the loan amount you need.";
  if (amount < limits.minAmount || amount > limits.maxAmount)
    return `Loan amount must be between ₹${limits.minAmount.toLocaleString("en-IN")} and ₹${limits.maxAmount.toLocaleString("en-IN")}.`;
  if (!oneOf(PURPOSES, str(raw, "purpose"))) return "Please choose what the loan is for.";
  return "";
}

/** Returns the first error for the given step (index into APPLY_STEPS), or "" if the step is valid. */
export function checkStep(step: number, raw: Raw, limits: AmountLimits): string {
  switch (step) {
    case 0: {
      const nameErr = nameError(str(raw, "name"));
      if (nameErr) return nameErr;
      if (!PAN_RE.test(str(raw, "pan").toUpperCase())) return "Please enter a valid individual PAN (e.g. ABCPE1234F).";
      const dob = str(raw, "dob");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(dob))) return "Please enter your date of birth.";
      const age = ageOn(dob);
      if (age < 21 || age > 60) return "Applicants must be between 21 and 60 years old.";
      if (!oneOf(GENDERS, str(raw, "gender"))) return "Please select your gender.";
      const email = str(raw, "email");
      if (!EMAIL_RE.test(email) || email.length > 120) return "Please enter a valid email address.";
      return "";
    }
    case 1: {
      const employment = str(raw, "employment");
      if (!oneOf(EMPLOYMENT, employment)) return "Please choose salaried or self-employed.";
      const employer = str(raw, "employer");
      if (employer.length < 2 || employer.length > 100)
        return employment === "Salaried" ? "Please enter your company name." : "Please enter your business name.";
      const income = Number(digits(raw, "income"));
      if (!income || income < 10_000 || income > 1_00_00_000) return "Please enter your monthly income (minimum ₹10,000).";
      if (!oneOf(EXPERIENCE, str(raw, "experience")))
        return employment === "Salaried" ? "Please select your work experience." : "Please select how long you have run your business.";
      if (employment === "Salaried" && !oneOf(SALARY_MODES, str(raw, "salaryMode"))) return "Please select how you receive your salary.";
      const loanErr = checkLoanAmount(raw, limits);
      if (loanErr) return loanErr;
      if (!CIBIL_BANDS.some((b) => b.v === str(raw, "cibil"))) return "Please select your CIBIL score range.";
      const existing = Number(digits(raw, "existingEmi")) || 0;
      if (existing >= income) return "Your existing EMIs look higher than your income. Please check the amounts.";
      return "";
    }
    case 2:
      return str(raw, "selfie") === "1" ? "" : "Please take a live photo to verify it's you.";
    case 3: {
      const own = digits(raw, "phone");
      const seen = new Set<string>();
      for (const i of [1, 2]) {
        const label = i === 1 ? "family reference" : "second reference";
        if (nameError(str(raw, `ref${i}Name`), `the full name of your ${label}`)) return `Please enter the full name of your ${label}.`;
        const rel = str(raw, `ref${i}Relation`);
        if (!(i === 1 ? oneOf(FAMILY_RELATIONS, rel) : oneOf(OTHER_RELATIONS, rel) || oneOf(FAMILY_RELATIONS, rel)))
          return `Please select your relation with your ${label}.`;
        const p = digits(raw, `ref${i}Phone`);
        if (!PHONE_RE.test(p)) return `Please enter a valid mobile number for your ${label}.`;
        if (p === own) return "A reference's mobile number can't be your own number.";
        if (seen.has(p)) return "Please give two different mobile numbers for your references.";
        seen.add(p);
      }
      return "";
    }
    case 4: {
      const tenure = Number(str(raw, "tenure"));
      if (!TENURES.includes(tenure as (typeof TENURES)[number])) return "Please choose a repayment plan.";
      const limit = offerFor(offerInput(raw), tenure, limits.maxAmount).amount;
      if (limit < limits.minAmount)
        return "Sorry, with your current income and existing EMIs we can't make an offer right now.";
      const picked = Number(digits(raw, "loanAmount"));
      if (picked && (picked < limits.minAmount || picked > limit))
        return `Please choose an amount between ₹${limits.minAmount.toLocaleString("en-IN")} and ₹${limit.toLocaleString("en-IN")}.`;
      return "";
    }
    case 5: {
      if (nameError(str(raw, "accHolder"), "the account holder's name")) return "Please enter the account holder's name as in your bank.";
      const acc = digits(raw, "accNumber");
      if (!ACCOUNT_RE.test(acc)) return "Please enter a valid bank account number (9–18 digits).";
      if (digits(raw, "accNumber2") !== acc) return "The account numbers don't match. Please re-enter.";
      if (!IFSC_RE.test(str(raw, "ifsc").toUpperCase())) return "Please enter a valid 11-character IFSC (e.g. SBIN0001234).";
      const bank = str(raw, "bankName");
      if (bank.length < 2 || bank.length > 80) return "Please enter your bank's name.";
      return "";
    }
    case 6: {
      if (!PHONE_RE.test(digits(raw, "phone"))) return "Please enter a valid 10-digit mobile number.";
      if (!(raw.consent === true || raw.consent === "on")) return "Please accept the consent to continue.";
      return "";
    }
  }
  return "";
}

export function validateApplication(raw: Raw, limits: AmountLimits): { app?: Application; error?: string } {
  for (let s = 0; s < APPLY_STEPS.length; s++) {
    const error = checkStep(s, raw, limits);
    if (error) return { error };
  }
  const tenure = Number(str(raw, "tenure"));
  const offer = planFor(chosenAmount(Number(digits(raw, "loanAmount")), offerInput(raw), tenure, limits.maxAmount), tenure);
  const employment = str(raw, "employment");
  const ref = (i: number): Reference => ({
    name: str(raw, `ref${i}Name`).replace(/\s+/g, " "),
    relation: str(raw, `ref${i}Relation`),
    phone: digits(raw, `ref${i}Phone`),
  });
  return {
    app: {
      phone: digits(raw, "phone"),
      name: str(raw, "name").replace(/\s+/g, " "),
      pan: str(raw, "pan").toUpperCase(),
      dob: str(raw, "dob"),
      gender: str(raw, "gender"),
      email: str(raw, "email").toLowerCase(),
      employment,
      employer: str(raw, "employer"),
      income: Number(digits(raw, "income")),
      experience: str(raw, "experience"),
      salaryMode: employment === "Salaried" ? str(raw, "salaryMode") : "",
      amount: Number(digits(raw, "amount")),
      purpose: str(raw, "purpose"),
      cibil: str(raw, "cibil"),
      existingEmi: Number(digits(raw, "existingEmi")) || 0,
      references: [ref(1), ref(2)],
      tenure,
      offerAmount: offer.amount,
      emi: offer.emi,
      rate: OFFER_RATE,
      accHolder: str(raw, "accHolder").replace(/\s+/g, " "),
      accNumber: digits(raw, "accNumber"),
      ifsc: str(raw, "ifsc").toUpperCase(),
      bankName: str(raw, "bankName"),
    },
  };
}

/* ───────── Customer documents ───────── */

export const DOC_KINDS = [
  { key: "pan", label: "PAN card", hint: "Front side, all 10 characters readable" },
  { key: "aadhaar", label: "Aadhaar card", hint: "Front and back, or the e-Aadhaar PDF" },
  { key: "passbook", label: "Bank passbook / statement", hint: "First page of passbook, or last 3 months' statement" },
] as const;
export type DocKind = (typeof DOC_KINDS)[number]["key"] | "selfie";
export const DOC_MAX_BYTES = 4 * 1024 * 1024;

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
