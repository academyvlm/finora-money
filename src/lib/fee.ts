// Application processing fee: slab by loan amount, plus GST. Shared by browser and server (no server-only imports).
import type { Loan } from "@/config/site";
import { inrShort } from "./format";

export type FeeRules = Pick<Loan, "feeBelow" | "feeAbove" | "feeSlab" | "feeGst">;

/** "₹470.82", "₹199": whole rupees without decimals, otherwise exactly 2. */
export const rupees = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

/** The fee for a loan amount. Computed in paise so the charge is always a whole number of paise. */
export function feeFor(amount: number, rules: FeeRules) {
  const base = amount < rules.feeSlab ? rules.feeBelow : rules.feeAbove;
  const basePaise = base * 100;
  const gstPaise = Math.round((basePaise * rules.feeGst) / 100);
  const totalPaise = basePaise + gstPaise;
  return { base, gst: gstPaise / 100, total: totalPaise / 100, totalPaise };
}

/** Short form for general copy: "₹199–₹399 + 18% GST". */
export const feeRange = (r: FeeRules) => `₹${r.feeBelow}–₹${r.feeAbove} + ${r.feeGst}% GST`;

/** Full slab wording: "₹199 + 18% GST for loans below ₹2 Lakh, and ₹399 + 18% GST for ₹2 Lakh and above". */
export const feeSlabs = (r: FeeRules) => {
  const slab = inrShort(r.feeSlab).replace(" L", " Lakh");
  return `₹${r.feeBelow} + ${r.feeGst}% GST for loans below ${slab}, and ₹${r.feeAbove} + ${r.feeGst}% GST for ${slab} and above`;
};
