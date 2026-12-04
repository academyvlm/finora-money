"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { raiseComplaint, sendContact } from "@/app/actions";
import { COMPLAINT_TYPES, validateComplaint, validateContact } from "@/lib/forms";
import { FormError, Honeypot, PhoneField } from "./fields";
import { Check } from "./icons";

const card = "relative rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_-16px_rgb(19_35_58/0.2)] sm:p-8";

function Done({ title, children, onReset }: { title: string; children: React.ReactNode; onReset: () => void }) {
  return (
    <div role="status" className={card}>
      <span className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-600"><Check className="size-5" /></span>
      <h2 className="display mt-5 text-[24px] leading-tight">{title}</h2>
      <div className="mt-2 text-[15px] text-muted">{children}</div>
      <button className="btn-outline mt-6 h-10 text-[14px]" onClick={onReset}>Send another</button>
    </div>
  );
}

function useMessageForm<T>(
  validate: (raw: Record<string, unknown>) => { data?: T; error?: string },
  action: (raw: Record<string, unknown>) => Promise<{ ok: true; ref: string } | { ok: false; error: string }>,
) {
  const [error, setError] = useState("");
  const [ref, setRef] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget));
    const v = validate(raw);
    if (!v.data && !raw.website) return setError(v.error!);
    setError("");
    startTransition(async () => {
      const res = await action(raw);
      if (res.ok) setRef(res.ref);
      else setError(res.error);
    });
  }
  return { error, ref, pending, onSubmit, reset: () => setRef(null) };
}

export function ContactForm() {
  const f = useMessageForm(validateContact, sendContact);
  if (f.ref !== null)
    return (
      <Done title="Thank you, we've got your message." onReset={f.reset}>
        <p>Our team usually replies within one working day.{f.ref && <> Your reference is <b className="text-ink">{f.ref}</b>.</>}</p>
      </Done>
    );

  return (
    <form onSubmit={f.onSubmit} noValidate className={card} aria-labelledby="contact-form-title">
      <Honeypot />
      <h2 id="contact-form-title" className="text-[20px] font-bold">Send us a message</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="label">Your name</label>
          <input id="c-name" name="name" autoComplete="name" className="field" />
        </div>
        <div>
          <label htmlFor="c-email" className="label">Email</label>
          <input id="c-email" name="email" type="email" autoComplete="email" className="field" />
        </div>
        <PhoneField id="c-phone" />
        <div>
          <label htmlFor="c-subject" className="label">Subject</label>
          <input id="c-subject" name="subject" className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="c-message" className="label">Message</label>
          <textarea id="c-message" name="message" rows={5} className="field h-auto py-3" />
        </div>
      </div>
      <FormError>{f.error}</FormError>
      <button type="submit" disabled={f.pending} className="btn mt-6 w-full sm:w-auto">{f.pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}

export function ComplaintForm() {
  const f = useMessageForm(validateComplaint, raiseComplaint);
  if (f.ref !== null)
    return (
      <Done title="Your complaint has been registered." onReset={f.reset}>
        {f.ref && <p>Complaint number: <b className="text-ink">{f.ref}</b>. Please keep it for follow-up.</p>}
        <p className="mt-2">We acknowledge complaints within 2 working days and aim to resolve them within 7. If you are not satisfied, see the escalation steps on our <Link href="/grievance-redressal" className="link">Grievance Redressal</Link> page.</p>
      </Done>
    );

  return (
    <form onSubmit={f.onSubmit} noValidate className={card} aria-labelledby="complaint-form-title">
      <Honeypot />
      <h2 id="complaint-form-title" className="text-[20px] font-bold">Complaint details</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="g-name" className="label">Your name</label>
          <input id="g-name" name="name" autoComplete="name" className="field" />
        </div>
        <PhoneField id="g-phone" label="Registered mobile number" />
        <div>
          <label htmlFor="g-email" className="label">Email <span className="font-normal text-muted">(optional)</span></label>
          <input id="g-email" name="email" type="email" autoComplete="email" className="field" />
        </div>
        <div>
          <label htmlFor="g-ref" className="label">Application number <span className="font-normal text-muted">(if any)</span></label>
          <input id="g-ref" name="appRef" placeholder="FM…" className="field uppercase placeholder:normal-case" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="g-type" className="label">What is it about?</label>
          <select id="g-type" name="type" defaultValue="" className="field">
            <option value="" disabled>Select</option>
            {COMPLAINT_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="g-details" className="label">Describe the issue</label>
          <textarea id="g-details" name="details" rows={6} className="field h-auto py-3" placeholder="What happened, when, and who you spoke to." />
        </div>
      </div>
      <FormError>{f.error}</FormError>
      <button type="submit" disabled={f.pending} className="btn mt-6 w-full sm:w-auto">{f.pending ? "Submitting…" : "Submit complaint"}</button>
    </form>
  );
}
