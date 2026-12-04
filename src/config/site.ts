// ===== Client details =====
// SITE holds the fixed company identity (edit here). Contact details and loan figures below are only the
// DEFAULTS: admins change them live in /admin/settings. Read the live values with getSite() (server) or
// useSite() (client components) — never from BUSINESS_DEFAULTS / LOAN_DEFAULTS directly.
// Lead endpoint is NOT here: set LEAD_ENDPOINT in .env.local (kept server-side).

export const SITE = {
  brand: "Finora Money",
  tagline: "Smart Money, Simple Loans.",
  // Live domain, used for canonical URLs, sitemap and social previews.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.finoramoney.in",

  // Legal identity — REQUIRED before going live (RBI digital lending rules + Meta/Google ad policy)
  companyName: "Finora Money Services Pvt. Ltd.",
  cin: "U00000XX0000PTC000000",
  role: "Loan DSA / Lending Service Provider", // what the client actually is
  grievanceOfficer: {
    name: "Grievance Officer Name",
    email: "grievance@finoramoney.in",
    phone: "+91 90000 00000",
  },

  // Real NBFC / bank partners with their RBI registration numbers
  lenders: [
    { name: "Partner NBFC Ltd.", rbi: "N-00.00000" },
    { name: "Partner Bank Ltd.", rbi: "Scheduled Commercial Bank" },
  ],
} as const;

/** Contact details shown across the site. Editable in Admin → Settings → Business details. */
export type Business = {
  phone: string; // as displayed, e.g. "+91 90000 00000"
  whatsapp: string; // digits only, with country code
  email: string;
  address: { street: string; city: string; state: string; pin: string };
  hours: string;
};

/** Loan product figures — must match what partner lenders actually offer. Editable in Admin → Settings → Loan figures. */
export type Loan = {
  minAmount: number;
  maxAmount: number;
  minRate: number;
  maxRate: number;
  minTenure: number;
  maxTenure: number;
  // Refundable application processing fee (INR, before GST), returned upon loan approval:
  feeBelow: number; // for loans below feeSlab
  feeAbove: number; // for loans of feeSlab and above
  feeSlab: number; // loan amount where the higher fee starts
  feeGst: number; // GST % added on top of the fee
  processingFeeRange: string; // headline figure shown in Key facts
  processingFee: string;
};

export const BUSINESS_DEFAULTS: Business = {
  phone: "+91 90000 00000",
  whatsapp: "919000000000",
  email: "support@finoramoney.in",
  address: { street: "Office address", city: "City", state: "State", pin: "000000" },
  hours: "Mon – Sat: 10:00 AM – 6:00 PM",
};

export const LOAN_DEFAULTS: Loan = {
  minAmount: 50_000,
  maxAmount: 5_00_000,
  minRate: 10.99,
  maxRate: 24,
  minTenure: 6,
  maxTenure: 60,
  feeBelow: 199,
  feeAbove: 399,
  feeSlab: 2_00_000,
  feeGst: 18,
  processingFeeRange: "1% – 3%",
  processingFee: "1% – 3% of loan amount + GST, deducted from the disbursed amount",
};

export type Site = typeof SITE & Business & Loan;

export const DEFAULT_SITE: Site = { ...SITE, ...BUSINESS_DEFAULTS, ...LOAN_DEFAULTS };

export const fullAddress = (site: Pick<Site, "address">) => {
  const a = site.address;
  return `${a.street}, ${a.city}, ${a.state} – ${a.pin}`;
};
