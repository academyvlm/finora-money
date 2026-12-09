import { ImageResponse } from "next/og";
import { OFFER_RATE } from "@/lib/offer";
import { SITE } from "@/config/site";
import { inrShort } from "@/lib/format";
import { getSite } from "@/lib/settings";

export const alt = `${SITE.brand} – Personal Loan Online`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const site = await getSite();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#071f3b", color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 40, fontWeight: 600 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0f4c8a" /><path d="M11.5 23V9.5h9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M11.5 16.2h6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /><circle cx="22" cy="21.5" r="1.9" fill="#fff" opacity=".8" /></svg>
          {SITE.brand}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.1 }}>Personal Loan Online</div>
          <div style={{ fontSize: 34, marginTop: 20, color: "#b3cceb" }}>
            {`Up to ${inrShort(site.maxAmount).replace(" L", " Lakh")} · Fixed ${OFFER_RATE}% p.a. · RBI-registered lenders`}
          </div>
        </div>
        <div style={{ fontSize: 28, color: "#ffffff" }}>
          {`Refundable processing fee · Returned after approval.`}
        </div>
      </div>
    ),
    size,
  );
}
