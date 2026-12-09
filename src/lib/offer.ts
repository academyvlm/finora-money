// Indicative loan offer. Shared by browser (offer screen) and server (re-computed on submit). No server-only imports.
//
// How Indian lenders size a personal loan, in short:
//  1. Credit score: a weaker CIBIL score means a smaller share of the requested amount is sanctioned.
//  2. FOIR (fixed obligations to income ratio): all EMIs, old + new, are usually kept within 40–50% of take-home income.
// The approved amount is the lower of the two limits, so it is usually 70–90% of what was asked for. It is ONE amount
// for every tenure (the income check uses the longest tenure); the tenure only changes the EMI, like most loan apps.
import { emi } from "./format";

export const OFFER_RATE = 16; // % p.a., reducing balance
export const TENURES = [12, 24, 36] as const;
export const TENURE_TEXT = "12, 24 or 36 months";
export const FOIR = 0.5;

export const CIBIL_BANDS = [
  { v: "750 or above", pct: 90 },
  { v: "700 – 749", pct: 85 },
  { v: "650 – 699", pct: 80 },
  { v: "Below 650", pct: 70 },
  { v: "Don't know / no history", pct: 75 },
] as const;

export type OfferInput = { amount: number; income: number; existingEmi: number; cibil: string };
export type Offer = {
  tenure: number;
  amount: number; // offered principal, rounded down to ₹1,000
  emi: number;
  totalInterest: number;
  pct: number; // share of the requested amount
};

/** Largest principal whose EMI at `rate` over `months` is at most `maxEmi`. */
function principalFor(maxEmi: number, rate: number, months: number) {
  const r = rate / 1200;
  const f = (1 + r) ** months;
  return (maxEmi * (f - 1)) / (r * f);
}

/** The approved amount (same for every tenure) and what limited it: the credit score share, or income. */
export function approvedFor(input: OfferInput, maxAmount: number) {
  const band = CIBIL_BANDS.find((b) => b.v === input.cibil) ?? CIBIL_BANDS[4];
  const byScore = (input.amount * band.pct) / 100;
  const maxEmi = Math.max(0, input.income * FOIR - input.existingEmi);
  const byIncome = principalFor(maxEmi, OFFER_RATE, TENURES[TENURES.length - 1]);
  const amount = Math.max(0, Math.floor(Math.min(byScore, byIncome, maxAmount) / 1000) * 1000);
  return { amount, scorePct: band.pct, limitedBy: byIncome < byScore ? ("income" as const) : ("score" as const) };
}

export function offerFor(input: OfferInput, tenure: number, maxAmount: number): Offer {
  const amount = approvedFor(input, maxAmount).amount;
  const monthly = Math.round(emi(amount, OFFER_RATE, tenure));
  return {
    tenure,
    amount,
    emi: amount ? monthly : 0,
    totalInterest: amount ? monthly * tenure - amount : 0,
    pct: input.amount ? Math.round((amount / input.amount) * 100) : 0,
  };
}

/** EMI and interest for a chosen amount and tenure at the fixed rate. */
export function planFor(amount: number, tenure: number) {
  const monthly = amount ? Math.round(emi(amount, OFFER_RATE, tenure)) : 0;
  return { amount, tenure, emi: monthly, totalInterest: monthly * tenure - amount, totalPayable: monthly * tenure };
}

/**
 * The amount the applicant takes: what they picked on the offer screen, never more than the limit for the tenure.
 * Nothing picked (or an older saved form) means the full limit.
 */
export function chosenAmount(picked: number, input: OfferInput, tenure: number, maxAmount: number) {
  const limit = offerFor(input, tenure, maxAmount).amount;
  return picked > 0 ? Math.min(Math.round(picked / 1000) * 1000, limit) : limit;
}

export const offersFor = (input: OfferInput, maxAmount: number) => TENURES.map((t) => offerFor(input, t, maxAmount));
