/**
 * DEMO_MODE=1 runs a production build as a public demo: OTPs are shown on screen instead of sent by SMS,
 * payments use the simulated checkout, a "Demo" banner shows on every page, and search engines are told not to index it.
 * Never set it on the real site: anyone could then verify any number and "pay" without paying.
 */
export const demoMode = () => process.env.DEMO_MODE === "1";
