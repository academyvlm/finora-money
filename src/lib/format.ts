export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export const inrShort = (n: number) =>
  n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} L` : inr(n);

/** Standard reducing-balance EMI. rate = annual % */
export function emi(principal: number, rate: number, months: number) {
  const r = rate / 1200;
  if (r === 0) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

export const telHref = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;
export const waHref = (num: string, text?: string) =>
  `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "3 Dec, 7:34 PM" in IST. Formatted by hand so server and browser render identical text (no hydration mismatch). */
export const fmtIST = (iso: string | number) => {
  if (iso === "" || iso == null) return "—";
  const t = new Date(new Date(iso).getTime() + 330 * 60_000); // UTC+5:30
  const h = t.getUTCHours();
  const m = String(t.getUTCMinutes()).padStart(2, "0");
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}, ${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}`;
};
