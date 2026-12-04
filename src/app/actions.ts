"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { attemptAdminLogin, endAdminSession, endAllAdminSessions, isAdminSession } from "@/lib/admin";
import { PHONE_RE, checkLead, cleanDraft, validateApplication, validateComplaint, validateContact } from "@/lib/forms";
import { sendOtp, verifyOtp, type SendResult } from "@/lib/otp";
import { feeFor } from "@/lib/fee";
import { getSite } from "@/lib/settings";
import {
  createRazorpayOrder,
  devPaymentAllowed,
  razorpayConfigured,
  refundRazorpayPayment,
  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { endSession, getCustomer, startSession } from "@/lib/session";
import {
  ALL_STATUSES,
  createFeeOrder,
  createPaidApplication,
  forward,
  getApplicationByRef,
  getFeeOrder,
  isApprovedStatus,
  markApplicationRefunded,
  openApplication,
  getDraft,
  saveDraft,
  saveMessage,
  updateApplicationStatus,
  type AppStatus,
} from "@/lib/store";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

const cleanPhone = (v: unknown) => String(v ?? "").replace(/\D/g, "");

export async function requestOtp(phoneRaw: string): Promise<SendResult> {
  const phone = cleanPhone(phoneRaw);
  if (!PHONE_RE.test(phone)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  return sendOtp(phone, await clientIp());
}

export async function login(phoneRaw: string, code: string): Promise<Result> {
  const phone = cleanPhone(phoneRaw);
  if (!PHONE_RE.test(phone)) return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  const v = verifyOtp(phone, code.trim());
  if (!v.ok) return v;
  await startSession(phone);
  return { ok: true };
}

/**
 * First step of /apply: verifies name + mobile by OTP and starts the customer session, so the lead is
 * saved (Admin → Customers, and LEAD_ENDPOINT if set) even if the applicant stops before paying.
 */
export async function verifyApplicant(raw: Record<string, unknown>, code: string): Promise<Result<{ hasDraft: boolean }>> {
  const err = checkLead(raw);
  if (err) return { ok: false, error: err };
  const phone = cleanPhone(raw.phone);
  const name = String(raw.name).trim().replace(/\s+/g, " ");
  const current = await getCustomer();
  if (!current || current.phone !== phone) {
    const v = verifyOtp(phone, code.trim());
    if (!v.ok) return v;
    after(() => forward("lead", phone, { name, phone, source: "apply" }));
  }
  await startSession(phone, name);
  return { ok: true, hasDraft: !!getDraft(phone) };
}

/** Saves the application form so far (after each step), so the customer can log in later and continue from there. */
export async function saveApplicationDraft(raw: Record<string, unknown>): Promise<void> {
  const customer = await getCustomer();
  if (!customer) return;
  saveDraft(customer.phone, cleanDraft(raw));
}

export type PaymentOrderInit = {
  mode: "razorpay" | "dev";
  orderId: string;
  amountPaise: number;
  keyId?: string;
  prefill: { name: string; email: string; phone: string };
};

/**
 * Step 1 of application submission: validates form + OTP (or existing verified phone session),
 * checks for duplicate open applications, and creates an application-fee payment order (fee from site settings).
 */
export async function startApplicationPayment(
  raw: Record<string, unknown>,
  code: string,
): Promise<Result<PaymentOrderInit>> {
  const site = await getSite();
  const { app, error } = validateApplication(raw, site);
  if (!app) return { ok: false, error: error! };
  const feePaise = feeFor(app.amount, site).totalPaise; // slab by loan amount, plus GST

  // Check OTP unless this exact mobile number is already verified in the current session.
  const current = await getCustomer();
  if (!current || current.phone !== app.phone) {
    const v = verifyOtp(app.phone, code.trim());
    if (!v.ok) return v;
    await startSession(app.phone, app.name);
  }

  const existing = openApplication(app.phone);
  if (existing) {
    return {
      ok: false,
      error: `You already have an application in review (${existing.ref}). You can track it in your dashboard.`,
    };
  }

  const receipt = `FM_${app.phone}_${Date.now()}`.slice(0, 40);

  if (razorpayConfigured()) {
    const order = await createRazorpayOrder(receipt, app.phone, feePaise);
    if (!order.ok) return order;
    createFeeOrder(app.phone, order.orderId, "razorpay", feePaise, app);
    return {
      ok: true,
      mode: "razorpay",
      orderId: order.orderId,
      amountPaise: feePaise,
      keyId: order.keyId,
      prefill: { name: app.name, email: app.email, phone: app.phone },
    };
  }

  if (devPaymentAllowed()) {
    const orderId = `dev_order_${randomBytes(6).toString("hex")}`;
    createFeeOrder(app.phone, orderId, "dev", feePaise, app);
    return {
      ok: true,
      mode: "dev",
      orderId,
      amountPaise: feePaise,
      prefill: { name: app.name, email: app.email, phone: app.phone },
    };
  }

  console.error("Payment requested in production without RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET");
  return { ok: false, error: "Payment service is unavailable right now. Please call or WhatsApp us." };
}

/**
 * Step 2 of application submission: verifies payment (Razorpay HMAC signature or dev order)
 * and persists the paid application atomically.
 */
export async function completeApplicationPayment(
  raw: Record<string, unknown>,
  payment: { orderId: string; paymentId?: string; signature?: string },
): Promise<Result<{ ref: string }>> {
  const { app, error } = validateApplication(raw, await getSite());
  if (!app) return { ok: false, error: error! };

  const current = await getCustomer();
  if (!current || current.phone !== app.phone) {
    return { ok: false, error: "Mobile verification expired. Please verify your mobile number again." };
  }

  const order = getFeeOrder(payment.orderId);
  if (!order || order.phone !== app.phone || !(order.amount_paise > 0)) {
    return { ok: false, error: "Payment order not found. Please initiate payment again." };
  }
  if (order.status !== "created") {
    return { ok: false, error: "This payment has already been processed." };
  }

  let verifiedPaymentId: string;
  if (order.provider === "razorpay") {
    const pid = String(payment.paymentId ?? "").trim();
    const sig = String(payment.signature ?? "").trim();
    if (!pid || !sig || !verifyRazorpaySignature(order.order_id, pid, sig)) {
      return { ok: false, error: "Payment verification failed. If money was deducted, contact support." };
    }
    verifiedPaymentId = pid;
  } else {
    if (!devPaymentAllowed()) {
      return { ok: false, error: "Simulated payment is disabled in production." };
    }
    verifiedPaymentId = `dev_pay_${randomBytes(6).toString("hex")}`;
  }

  const created = createPaidApplication(app, {
    orderId: order.order_id,
    paymentId: verifiedPaymentId,
    provider: order.provider,
  });
  if (!created.ok) return created;

  after(() =>
    forward("application", created.ref, {
      ...app,
      feeAmount: order.amount_paise / 100,
      paymentStatus: "paid",
      paymentId: verifiedPaymentId,
    }),
  );
  return { ok: true, ref: created.ref };
}

export async function sendContact(raw: Record<string, unknown>): Promise<Result<{ ref: string }>> {
  if (raw.website) return { ok: true, ref: "" }; // honeypot: bots fill hidden fields
  const { data, error } = validateContact(raw);
  if (!data) return { ok: false, error: error! };
  const ref = saveMessage("contact", data);
  after(() => forward("contact", ref, data));
  return { ok: true, ref };
}

export async function raiseComplaint(raw: Record<string, unknown>): Promise<Result<{ ref: string }>> {
  if (raw.website) return { ok: true, ref: "" };
  const { data, error } = validateComplaint(raw);
  if (!data) return { ok: false, error: error! };
  const ref = saveMessage("complaint", data);
  after(() => forward("complaint", ref, data));
  return { ok: true, ref };
}

export async function logout() {
  await endSession();
  redirect("/");
}

/* ───────── Admin review & application-fee refund actions ───────── */

export async function adminLogin(email: string, password: string): Promise<Result> {
  return attemptAdminLogin(email, password);
}

export async function adminLogout() {
  await endAdminSession();
  redirect("/admin/login");
}

/** Signs out every admin session on every device, e.g. after a login you do not recognise. */
export async function adminLogoutEverywhere() {
  if (!(await isAdminSession())) redirect("/admin/login");
  endAllAdminSessions();
  await endAdminSession();
  redirect("/admin/login");
}

export async function adminUpdateApplication(
  ref: string,
  nextStatus: AppStatus,
  issueRefund = false,
): Promise<Result<{ refundId?: string }>> {
  if (!(await isAdminSession())) {
    return { ok: false, error: "Admin session expired. Please log in again." };
  }
  if (!ALL_STATUSES.includes(nextStatus)) {
    return { ok: false, error: "Invalid application status." };
  }
  const app = getApplicationByRef(ref);
  if (!app) {
    return { ok: false, error: "Application not found." };
  }

  if (issueRefund) {
    if (!isApprovedStatus(nextStatus)) {
      return { ok: false, error: "The application fee can only be refunded after the loan is approved (Sanctioned or Disbursed)." };
    }
    if (app.feeAmount <= 0) {
      return { ok: false, error: "This application has no fee on record." };
    }
    if (app.paymentStatus === "refunded") {
      updateApplicationStatus(ref, nextStatus);
      revalidatePath("/admin");
      revalidatePath("/dashboard");
      return { ok: true, refundId: app.refundId ?? undefined };
    }

    let refundId: string;
    if (app.paymentProvider === "razorpay") {
      if (!app.paymentId) return { ok: false, error: "Missing Razorpay payment ID for refund." };
      const res = await refundRazorpayPayment(app.paymentId, Math.round(app.feeAmount * 100), `RF_${app.ref}`);
      if (!res.ok) return res;
      refundId = res.refundId;
    } else {
      refundId = `dev_rfnd_${randomBytes(6).toString("hex")}`;
    }

    markApplicationRefunded(ref, nextStatus, refundId);
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { ok: true, refundId };
  }

  updateApplicationStatus(ref, nextStatus);
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { ok: true };
}
