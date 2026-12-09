"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { attemptAdminLogin, endAdminSession, endAllAdminSessions, isAdminSession } from "@/lib/admin";
import { DOC_KINDS, DOC_MAX_BYTES, PHONE_RE, checkLead, cleanDraft, validateApplication, validateComplaint, validateContact } from "@/lib/forms";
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
  hasDocument,
  saveDocument,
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

/** The live-photo step counts as done only if the server holds a selfie for this session's mobile. */
async function withSelfie(raw: Record<string, unknown>) {
  const c = await getCustomer();
  return { ...raw, selfie: c && hasDocument(c.phone, "selfie") ? "1" : "" };
}

/** Checks a file's first bytes, so the declared type can't be faked. */
function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  if (String.fromCharCode(...b.slice(0, 5)) === "%PDF-") return "application/pdf";
  return null;
}

/** Live photo from the camera step: a JPEG data URL captured in the browser. */
export async function saveSelfie(dataUrl: string): Promise<Result> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, error: "Your session expired. Please verify your mobile number again." };
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m || m[1].length > 1_000_000) return { ok: false, error: "Could not read the photo. Please try again." };
  const data = new Uint8Array(Buffer.from(m[1], "base64"));
  if (sniff(data) !== "image/jpeg") return { ok: false, error: "Could not read the photo. Please try again." };
  saveDocument(customer.phone, "selfie", { name: "live-photo.jpg", mime: "image/jpeg", data });
  return { ok: true };
}

/** KYC document upload from the dashboard (PAN, Aadhaar, bank passbook): JPG, PNG, WEBP or PDF up to 4 MB. */
export async function uploadDocument(form: FormData): Promise<Result> {
  const customer = await getCustomer();
  if (!customer) return { ok: false, error: "Your session expired. Please log in again." };
  const kind = String(form.get("kind") ?? "");
  const doc = DOC_KINDS.find((d) => d.key === kind);
  const file = form.get("file");
  if (!doc) return { ok: false, error: "Unknown document type." };
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Please choose a file to upload." };
  if (file.size > DOC_MAX_BYTES) return { ok: false, error: "File is too large. Please upload a file under 4 MB." };
  const data = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(data);
  if (!mime) return { ok: false, error: "Please upload a JPG, PNG or PDF file." };
  const name = file.name.replace(/[^\w. -]/g, "_").slice(0, 80) || `${doc.key}`;
  saveDocument(customer.phone, doc.key, { name, mime, data });
  revalidatePath("/dashboard");
  return { ok: true };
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
  const { app, error } = validateApplication(await withSelfie(raw), site);
  if (!app) return { ok: false, error: error! };
  const feePaise = feeFor(app.offerAmount, site).totalPaise; // slab by loan amount, plus GST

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
  const { app, error } = validateApplication(await withSelfie(raw), await getSite());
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
