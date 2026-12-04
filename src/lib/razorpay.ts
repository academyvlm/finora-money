import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { demoMode } from "./demo";

export const razorpayConfigured = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/** In development (or DEMO_MODE) without Razorpay keys, a simulated checkout modal is used so the flow can be tested. */
export const devPaymentAllowed = () => !razorpayConfigured() && (process.env.NODE_ENV !== "production" || demoMode());

function authHeader() {
  const token = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  return `Basic ${token}`;
}

export async function createRazorpayOrder(
  receipt: string,
  phone: string,
  amountPaise: number,
): Promise<{ ok: true; orderId: string; keyId: string } | { ok: false; error: string }> {
  if (!razorpayConfigured()) {
    return { ok: false, error: "Payment gateway is not configured." };
  }
  try {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: {
          phone,
          purpose: "Refundable loan application processing fee",
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as { id?: string; error?: { description?: string } };
    if (!res.ok || !data.id) {
      throw new Error(data.error?.description ?? `Razorpay responded ${res.status}`);
    }
    return { ok: true, orderId: data.id, keyId: process.env.RAZORPAY_KEY_ID! };
  } catch (e) {
    console.error("createRazorpayOrder failed", e);
    return { ok: false, error: "Could not start payment right now. Please try again." };
  }
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest();
  const actual = Buffer.from(signature, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function refundRazorpayPayment(
  paymentId: string,
  amountPaise: number,
  receipt?: string,
): Promise<{ ok: true; refundId: string } | { ok: false; error: string }> {
  if (!razorpayConfigured()) {
    return { ok: false, error: "Razorpay keys are not configured." };
  }
  try {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({
        amount: amountPaise,
        speed: "normal",
        receipt,
        notes: { reason: "Loan approved - application processing fee refund" },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await res.json()) as { id?: string; error?: { description?: string } };
    if (!res.ok || !data.id) {
      throw new Error(data.error?.description ?? `Razorpay refund responded ${res.status}`);
    }
    return { ok: true, refundId: data.id };
  } catch (e) {
    console.error("refundRazorpayPayment failed", e);
    const msg = e instanceof Error ? e.message : "Could not process Razorpay refund.";
    return { ok: false, error: msg };
  }
}
