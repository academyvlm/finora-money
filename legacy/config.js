// ===== Client details — change everything here, nothing else needs editing =====
window.SITE = {
  brand: "CrediSetu",
  tagline: "Your Goals, Our Bridge.",
  phone: "+91 90000 00000",          // client's business number
  whatsapp: "919000000000",           // digits only, with country code
  email: "support@credisetu.in",
  address: "Office address, City, State – PIN",
  hours: "Mon – Sat: 10:00 AM – 6:00 PM",

  // Legal identity — REQUIRED before going live (RBI digital lending rules + Meta ad policy)
  companyName: "CrediSetu Services Pvt. Ltd.",
  cin: "CIN: U00000XX0000PTC000000",
  role: "Loan DSA / Lending Service Provider", // what the client actually is
  // Real NBFC / bank partners with their RBI registration numbers
  lenders: [
    { name: "Partner NBFC Ltd.", rbi: "N-00.00000" },
    { name: "Partner Bank Ltd.", rbi: "Scheduled Commercial Bank" }
  ],

  // Loan product figures — must match what partner lenders actually offer
  minAmount: 50000,
  maxAmount: 2500000,
  minRate: 10.99,
  maxRate: 24,
  minTenure: 6,
  maxTenure: 60,
  processingFee: "1% – 3% of loan amount + GST, deducted from the disbursed amount",

  // Where leads go. Leave empty to send each lead to WhatsApp instead.
  // Works with a Google Apps Script web app, Formspree, or your own API (POST JSON).
  leadEndpoint: ""
};
