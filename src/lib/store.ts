import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import type { Application, Complaint, Contact, DocKind, Draft } from "./forms";

export type AppStatus = "submitted" | "under_review" | "lender_matched" | "sanctioned" | "disbursed" | "rejected" | "withdrawn";
export type PaymentStatus = "paid" | "refunded" | "forfeited";
export type PaymentProvider = "razorpay" | "dev";

export const ALL_STATUSES: AppStatus[] = [
  "submitted",
  "under_review",
  "lender_matched",
  "sanctioned",
  "disbursed",
  "rejected",
  "withdrawn",
];

export const STATUS_FLOW: { key: AppStatus; label: string; help: string }[] = [
  { key: "submitted", label: "Application submitted", help: "We have received your details and refundable application fee." },
  { key: "under_review", label: "Under review", help: "An advisor is checking your profile and will call you." },
  { key: "lender_matched", label: "Lender matched", help: "Complete KYC on the lender's own app or website." },
  { key: "sanctioned", label: "Loan approved", help: "Loan approved — your application fee is eligible for refund." },
  { key: "disbursed", label: "Disbursed", help: "Money has been credited to your bank account." },
];

export const isApprovedStatus = (s: AppStatus) => s === "sanctioned" || s === "disbursed";

const newRef = (prefix: string) => {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `${prefix}${ymd}${randomBytes(3).toString("hex").toUpperCase()}`;
};

export function openApplication(phone: string) {
  return db
    .prepare(
      `SELECT ref FROM applications WHERE phone = ? AND status IN ('submitted','under_review')
       AND created_at > datetime('now', '-1 day') ORDER BY id DESC LIMIT 1`,
    )
    .get(phone) as { ref: string } | undefined;
}

export type FeeOrder = {
  order_id: string;
  phone: string;
  amount_paise: number;
  provider: PaymentProvider;
  status: "created" | "paid";
  payment_id: string | null;
};

export function createFeeOrder(phone: string, orderId: string, provider: PaymentProvider, amountPaise: number, app?: Application) {
  db.prepare("INSERT INTO payment_orders (order_id, phone, amount_paise, provider, data) VALUES (?, ?, ?, ?, ?)").run(
    orderId,
    phone,
    amountPaise,
    provider,
    app ? JSON.stringify(app) : null,
  );
}

export function getFeeOrder(orderId: string): FeeOrder | undefined {
  return db
    .prepare("SELECT order_id, phone, amount_paise, provider, status, payment_id FROM payment_orders WHERE order_id = ?")
    .get(orderId) as FeeOrder | undefined;
}

export function createPaidApplication(
  app: Application,
  payment: { orderId: string; paymentId: string; provider: PaymentProvider },
): { ok: true; ref: string } | { ok: false; error: string } {
  const ref = newRef("FM");
  db.exec("BEGIN IMMEDIATE");
  try {
    const order = db
      .prepare("SELECT order_id, phone, amount_paise, status FROM payment_orders WHERE order_id = ?")
      .get(payment.orderId) as { order_id: string; phone: string; amount_paise: number; status: string } | undefined;

    // The fee is whatever was charged when the order was created (admins can change the fee later).
    if (!order || order.phone !== app.phone || !(order.amount_paise > 0)) {
      db.exec("ROLLBACK");
      return { ok: false, error: "Invalid payment order. Please try again." };
    }
    if (order.status !== "created") {
      db.exec("ROLLBACK");
      return { ok: false, error: "This payment has already been used for an application." };
    }
    const existing = openApplication(app.phone);
    if (existing) {
      db.exec("ROLLBACK");
      return {
        ok: false,
        error: `You already have an application in review (${existing.ref}). You can track it in your dashboard.`,
      };
    }

    db.prepare("DELETE FROM drafts WHERE phone = ?").run(app.phone); // submitted: nothing left to resume
    db.prepare("UPDATE payment_orders SET status = 'paid', payment_id = ? WHERE order_id = ?").run(
      payment.paymentId,
      payment.orderId,
    );
    db.prepare(
      `INSERT INTO applications
        (ref, phone, data, amount, fee_amount, payment_status, payment_provider, razorpay_order_id, razorpay_payment_id, paid_at)
       VALUES (?, ?, ?, ?, ?, 'paid', ?, ?, ?, datetime('now'))`,
    ).run(ref, app.phone, JSON.stringify(app), app.offerAmount, order.amount_paise / 100, payment.provider, payment.orderId, payment.paymentId);

    db.exec("COMMIT");
    return { ok: true, ref };
  } catch (e) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw e;
  }
}

export type AppRow = {
  ref: string;
  amount: number;
  status: AppStatus;
  created_at: string;
  updated_at: string;
  purpose: string;
  employment: string;
  requested: number | null; // amount asked for, when an offer was accepted (older applications: null)
  tenure: number | null;
  emi: number | null;
  rate: number | null;
  feeAmount: number;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProvider | null;
  paymentId: string | null;
  refundId: string | null;
  paidAt: string | null;
  refundedAt: string | null;
};

type RawAppDbRow = {
  ref: string;
  phone: string;
  amount: number;
  status: AppStatus;
  data: string;
  fee_amount: number;
  payment_status: PaymentStatus;
  payment_provider: PaymentProvider | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  refund_id: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
};

export function applicationsFor(phone: string): AppRow[] {
  const rows = db
    .prepare(
      `SELECT ref, phone, amount, status, data, fee_amount, payment_status, payment_provider,
              razorpay_order_id, razorpay_payment_id, refund_id, paid_at, refunded_at, created_at, updated_at
       FROM applications WHERE phone = ? ORDER BY id DESC`,
    )
    .all(phone) as RawAppDbRow[];
  return rows.map((r) => {
    const d = JSON.parse(r.data) as Application;
    return {
      ref: r.ref,
      amount: r.amount,
      status: r.status,
      created_at: r.created_at,
      updated_at: r.updated_at,
      purpose: d.purpose,
      employment: d.employment,
      requested: d.offerAmount ? d.amount : null,
      tenure: d.tenure ?? null,
      emi: d.emi ?? null,
      rate: d.rate ?? null,
      feeAmount: r.fee_amount,
      paymentStatus: r.payment_status,
      paymentProvider: r.payment_provider,
      paymentId: r.razorpay_payment_id,
      refundId: r.refund_id,
      paidAt: r.paid_at,
      refundedAt: r.refunded_at,
    };
  });
}

export type AdminAppRow = AppRow & {
  phone: string;
  name: string;
  pan: string;
  email: string;
  employer: string;
  income: number;
  city: string;
  pincode: string;
  orderId: string | null;
  data: Partial<Application>;
  docs: DocMeta[];
};

function mapAdminRow(r: RawAppDbRow): AdminAppRow {
  const d = JSON.parse(r.data) as Application;
  return {
    ref: r.ref,
    phone: r.phone,
    name: d.name,
    pan: d.pan,
    email: d.email,
    amount: r.amount,
    purpose: d.purpose,
    employment: d.employment,
    requested: d.offerAmount ? d.amount : null,
    tenure: d.tenure ?? null,
    emi: d.emi ?? null,
    rate: d.rate ?? null,
    data: d,
    docs: documentsFor(r.phone),
    employer: d.employer,
    income: d.income,
    city: d.city ?? "",
    pincode: d.pincode ?? "",
    status: r.status,
    feeAmount: r.fee_amount,
    paymentStatus: r.payment_status,
    paymentProvider: r.payment_provider,
    orderId: r.razorpay_order_id,
    paymentId: r.razorpay_payment_id,
    refundId: r.refund_id,
    paidAt: r.paid_at,
    refundedAt: r.refunded_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export function allApplications(): AdminAppRow[] {
  const rows = db
    .prepare(
      `SELECT ref, phone, amount, status, data, fee_amount, payment_status, payment_provider,
              razorpay_order_id, razorpay_payment_id, refund_id, paid_at, refunded_at, created_at, updated_at
       FROM applications ORDER BY id DESC`,
    )
    .all() as RawAppDbRow[];
  return rows.map(mapAdminRow);
}

export function getApplicationByRef(ref: string): AdminAppRow | undefined {
  const row = db
    .prepare(
      `SELECT ref, phone, amount, status, data, fee_amount, payment_status, payment_provider,
              razorpay_order_id, razorpay_payment_id, refund_id, paid_at, refunded_at, created_at, updated_at
       FROM applications WHERE ref = ?`,
    )
    .get(ref) as RawAppDbRow | undefined;
  return row ? mapAdminRow(row) : undefined;
}

/* ───────── Customer journey tracking (admin) ───────── */

/** Where a customer is right now: before applying (first three) or their latest application's status. */
export type JourneyStage = "otp_sent" | "verified" | "in_progress" | "payment_pending" | AppStatus;

export type CustomerJourney = {
  phone: string;
  name: string | null;
  stage: JourneyStage;
  firstSeen: string; // ISO
  lastActivity: string; // ISO
  details: Partial<Application> | null; // from the latest application, or the form they filled before paying
  appRef: string | null;
  appCount: number;
  feeAmount: number;
  paymentStatus: PaymentStatus | null;
  paymentId: string | null;
  refundId: string | null;
};

const sqlIso = (s: string) => new Date(s.replace(" ", "T") + "Z").toISOString();
const SESSION_DAYS_MS = 30 * 24 * 3600 * 1000; // must match the session cookie lifetime in session.ts

const parse = (s: string | null): Partial<Application> | null => {
  if (!s) return null;
  try {
    return JSON.parse(s) as Partial<Application>;
  } catch {
    return null;
  }
};

/**
 * Every mobile number that has interacted with the site, and the furthest step it reached.
 * OTP requests that were never verified are kept for 24 hours only (see otp.ts), so they appear for a day.
 */
export function customerJourneys(): CustomerJourney[] {
  const map = new Map<string, CustomerJourney & { lastAppAt: string; lastPendingOrderAt: string }>();
  const get = (phone: string) => {
    let j = map.get(phone);
    if (!j) {
      j = {
        phone,
        name: null,
        stage: "otp_sent",
        firstSeen: "",
        lastActivity: "",
        details: null,
        appRef: null,
        appCount: 0,
        feeAmount: 0,
        paymentStatus: null,
        paymentId: null,
        refundId: null,
        lastAppAt: "",
        lastPendingOrderAt: "",
      };
      map.set(phone, j);
    }
    return j;
  };
  const touch = (j: CustomerJourney, t: string) => {
    if (!j.firstSeen || t < j.firstSeen) j.firstSeen = t;
    if (t > j.lastActivity) j.lastActivity = t;
  };

  const otps = db.prepare("SELECT phone, MIN(sent_at) AS first, MAX(sent_at) AS last FROM otp_sends GROUP BY phone").all() as {
    phone: string;
    first: number;
    last: number;
  }[];
  for (const o of otps) {
    const j = get(o.phone);
    touch(j, new Date(o.first).toISOString());
    touch(j, new Date(o.last).toISOString());
  }

  const customers = db.prepare("SELECT phone, name, created_at FROM customers").all() as {
    phone: string;
    name: string | null;
    created_at: string;
  }[];
  for (const c of customers) {
    const j = get(c.phone);
    j.name = c.name;
    j.stage = "verified";
    touch(j, sqlIso(c.created_at));
  }

  // Saved, unfinished forms: shows admins what a customer filled in before stopping.
  const drafts = db.prepare("SELECT phone, data, updated_at FROM drafts").all() as { phone: string; data: string; updated_at: number }[];
  for (const d of drafts) {
    const j = map.get(d.phone);
    const raw = parse(d.data) as Record<string, unknown> | null;
    if (!j || !raw) continue;
    // Drafts keep form text; money fields may include commas from older saves ("5,00,000").
    const num = (v: unknown) => (v ? Number(String(v).replace(/\D/g, "")) || undefined : undefined);
    j.details = { ...raw, amount: num(raw.amount), income: num(raw.income) } as Partial<Application>;
    j.stage = "in_progress";
    touch(j, new Date(d.updated_at).toISOString());
  }

  const logins = db.prepare("SELECT phone, MAX(expires_at) AS exp FROM sessions GROUP BY phone").all() as { phone: string; exp: number }[];
  for (const l of logins) {
    const j = map.get(l.phone);
    if (j) touch(j, new Date(l.exp - SESSION_DAYS_MS).toISOString());
  }

  const orders = db
    .prepare("SELECT phone, status, data, created_at FROM payment_orders ORDER BY created_at ASC")
    .all() as { phone: string; status: string; data: string | null; created_at: string }[];
  for (const o of orders) {
    const j = get(o.phone);
    const t = sqlIso(o.created_at);
    touch(j, t);
    if (o.status !== "paid") j.lastPendingOrderAt = t;
    const d = parse(o.data);
    if (d) {
      j.details = d;
      j.name = d.name ?? j.name;
    }
  }

  const apps = db
    .prepare(
      `SELECT ref, phone, status, data, fee_amount, payment_status, razorpay_payment_id, refund_id, created_at, updated_at
       FROM applications ORDER BY id ASC`,
    )
    .all() as Pick<
    RawAppDbRow,
    "ref" | "phone" | "status" | "data" | "fee_amount" | "payment_status" | "razorpay_payment_id" | "refund_id" | "created_at" | "updated_at"
  >[];
  for (const a of apps) {
    const j = get(a.phone);
    const created = sqlIso(a.created_at);
    touch(j, created);
    touch(j, sqlIso(a.updated_at));
    const d = parse(a.data);
    j.details = d;
    j.name = d?.name ?? j.name;
    j.appRef = a.ref;
    j.appCount++;
    j.lastAppAt = created;
    j.feeAmount = a.fee_amount;
    j.paymentStatus = a.payment_status;
    j.paymentId = a.razorpay_payment_id;
    j.refundId = a.refund_id;
  }

  return [...map.values()]
    .map(({ lastAppAt, lastPendingOrderAt, ...j }) => {
      if (j.appRef) {
        const latest = apps.findLast((a) => a.ref === j.appRef)!;
        // A newer unpaid order than the latest application means they are trying again.
        j.stage = lastPendingOrderAt > lastAppAt ? "payment_pending" : latest.status;
      } else if (lastPendingOrderAt) {
        j.stage = "payment_pending";
      }
      return j;
    })
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

export function updateApplicationStatus(ref: string, status: AppStatus) {
  const stopped = status === "rejected" || status === "withdrawn";
  db.prepare(
    `UPDATE applications
     SET status = ?,
         payment_status = CASE
           WHEN fee_amount > 0 AND payment_status = 'paid' AND ? = 1 THEN 'forfeited'
           WHEN fee_amount > 0 AND payment_status = 'forfeited' AND ? = 0 THEN 'paid'
           ELSE payment_status
         END,
         updated_at = datetime('now')
     WHERE ref = ?`,
  ).run(status, stopped ? 1 : 0, stopped ? 1 : 0, ref);
}

export function markApplicationRefunded(ref: string, status: AppStatus, refundId: string) {
  db.prepare(
    `UPDATE applications
     SET status = ?,
         payment_status = 'refunded',
         refund_id = ?,
         refunded_at = datetime('now'),
         updated_at = datetime('now')
     WHERE ref = ? AND fee_amount > 0 AND payment_status IN ('paid', 'forfeited')`,
  ).run(status, refundId, ref);
}

export function saveMessage(kind: "contact" | "complaint", data: Contact | Complaint) {
  const ref = newRef(kind === "contact" ? "CT" : "GR");
  db.prepare("INSERT INTO messages (kind, ref, data) VALUES (?, ?, ?)").run(kind, ref, JSON.stringify(data));
  return ref;
}

/** Copies a submission to LEAD_ENDPOINT (Google Apps Script / CRM) if one is configured. Never blocks the user. */
export async function forward(type: string, ref: string, payload: object) {
  const endpoint = process.env.LEAD_ENDPOINT;
  if (!endpoint) return;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, ref, ...payload, at: new Date().toISOString() }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Lead endpoint responded ${res.status}`);
  } catch (e) {
    console.error(`forward ${type} ${ref} failed`, e);
  }
}

/* ───────── Unfinished application (draft) ───────── */

export function getDraft(phone: string): Draft | null {
  const row = db.prepare("SELECT data FROM drafts WHERE phone = ?").get(phone) as { data: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.data) as Draft;
  } catch {
    return null;
  }
}

export function saveDraft(phone: string, data: Draft) {
  db.prepare(
    `INSERT INTO drafts (phone, data, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (phone) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  ).run(phone, JSON.stringify(data), Date.now());
}

/* ───────── Customer documents (live selfie + KYC uploads) ───────── */

export type DocMeta = { id: number; kind: DocKind; fileName: string; mime: string; size: number; createdAt: number };

export function saveDocument(phone: string, kind: DocKind, file: { name: string; mime: string; data: Uint8Array }) {
  db.prepare(
    `INSERT INTO documents (phone, kind, file_name, mime, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (phone, kind) DO UPDATE SET file_name = excluded.file_name, mime = excluded.mime, size = excluded.size,
       data = excluded.data, created_at = excluded.created_at`,
  ).run(phone, kind, file.name, file.mime, file.data.byteLength, file.data, Date.now());
}

export function documentsFor(phone: string): DocMeta[] {
  return db
    .prepare(
      `SELECT id, kind, file_name AS fileName, mime, size, created_at AS createdAt FROM documents WHERE phone = ? ORDER BY id`,
    )
    .all(phone) as DocMeta[];
}

export const hasDocument = (phone: string, kind: DocKind) =>
  !!db.prepare("SELECT 1 FROM documents WHERE phone = ? AND kind = ?").get(phone, kind);

export function getDocument(id: number) {
  return db.prepare("SELECT phone, kind, file_name AS fileName, mime, data FROM documents WHERE id = ?").get(id) as
    | { phone: string; kind: DocKind; fileName: string; mime: string; data: Uint8Array }
    | undefined;
}
