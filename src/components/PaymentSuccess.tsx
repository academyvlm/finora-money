"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { inr } from "@/lib/format";
import { OFFER_RATE } from "@/lib/offer";
import { ArrowRight, FileText } from "./icons";

const COLORS = ["#0f4c8a", "#1e63b5", "#16a34a", "#f59e0b", "#38bdf8", "#ec4899"];
// Fixed confetti layout (no Math.random during render, so it renders the same every time).
const PIECES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2;
  const dist = 120 + ((i * 37) % 90);
  return {
    x: Math.round(Math.cos(angle) * dist),
    y: Math.round(Math.sin(angle) * dist * 0.8 - 40),
    r: (i * 97) % 720,
    c: COLORS[i % COLORS.length],
    d: (i % 5) * 40,
    round: i % 3 === 0,
  };
});

/** Full-screen confirmation after the processing fee is paid: animated tick, then dashboard / upload documents. */
export function PaymentSuccess({ appRef, name, offerAmount, tenure, emi, fee }: {
  appRef: string;
  name: string;
  offerAmount: number;
  tenure: number;
  emi: number;
  fee: string;
}) {
  const primary = useRef<HTMLAnchorElement>(null);
  useEffect(() => primary.current?.focus(), []);
  const first = name.split(" ")[0];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="paid-title" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-950/70 p-4 backdrop-blur-sm">
      <div className="anim-pop relative w-full max-w-md overflow-hidden rounded-3xl bg-white p-7 text-center shadow-2xl">
        <div className="relative mx-auto grid size-24 place-items-center">
          {PIECES.map((p, i) => (
            <span
              key={i}
              aria-hidden
              className={`anim-confetti absolute size-2.5 ${p.round ? "rounded-full" : "rounded-[2px]"}`}
              style={{ background: p.c, animationDelay: `${250 + p.d}ms`, ["--x" as string]: `${p.x}px`, ["--y" as string]: `${p.y}px`, ["--r" as string]: `${p.r}deg` }}
            />
          ))}
          <span aria-hidden className="anim-ripple absolute inset-0 rounded-full bg-green-200" />
          <span className="relative grid size-24 place-items-center rounded-full bg-ok shadow-[0_10px_30px_-8px_rgb(22_163_74/0.6)]">
            <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="white" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path className="anim-draw" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
        </div>

        <h2 id="paid-title" className="anim-fade-up mt-6 text-[24px] font-bold [animation-delay:400ms]">Payment successful!</h2>
        <p className="anim-fade-up mt-1.5 text-[14.5px] text-muted [animation-delay:500ms]">
          Thank you{first ? `, ${first}` : ""}. Your {fee} processing fee is paid and your application has been submitted.
        </p>

        <dl className="anim-fade-up mt-5 grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-paper text-center [animation-delay:600ms]">
          {[
            { k: "Loan offer", v: inr(offerAmount) },
            { k: `EMI @ ${OFFER_RATE}%`, v: `${inr(emi)}/mo` },
            { k: "Tenure", v: `${tenure} months` },
          ].map((i) => (
            <div key={i.k} className="px-2 py-3">
              <dt className="text-[11.5px] text-muted">{i.k}</dt>
              <dd className="mt-0.5 font-heading text-[14.5px] font-bold tabular-nums">{i.v}</dd>
            </div>
          ))}
        </dl>
        <p className="anim-fade-up mt-3 text-[13px] text-muted [animation-delay:650ms]">
          Application no. <b className="font-mono text-ink">{appRef}</b>
        </p>

        <div className="anim-fade-up mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-[13px] text-amber-900 [animation-delay:700ms]">
          <b>Next step:</b> upload your PAN, Aadhaar and bank passbook so your advisor can send your file to the lender faster.
        </div>

        <div className="anim-fade-up mt-5 grid gap-2.5 [animation-delay:800ms]">
          <Link ref={primary} href={`/dashboard?new=${appRef}#documents`} className="btn h-12 w-full">
            <FileText className="size-4" /> Upload documents
          </Link>
          <Link href={`/dashboard?new=${appRef}`} className="btn-outline h-12 w-full">
            Go to dashboard <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
