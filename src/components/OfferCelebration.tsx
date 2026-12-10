"use client";

import { useEffect, useState } from "react";

const COLORS = ["#0f4c8a", "#1e63b5", "#16a34a", "#f59e0b", "#38bdf8", "#ec4899", "#facc15", "#8b5cf6"];
// Colourful paper raining over the whole screen. Fixed layout (no Math.random during render).
const PAPER = Array.from({ length: 80 }, (_, i) => ({
  left: (i * 37) % 100,
  w: 6 + (i % 4) * 2,
  h: 10 + ((i * 7) % 3) * 3,
  sway: ((i * 53) % 160) - 80,
  r: 360 + ((i * 97) % 720),
  flip: 540 + ((i * 41) % 540),
  dur: 2600 + ((i * 131) % 1800),
  delay: (i * 71) % 1500,
  c: COLORS[i % COLORS.length],
}));
const RAIN_MS = Math.max(...PAPER.map((p) => p.dur + p.delay));

/** Paper confetti falling over the page. It never blocks clicks or scrolling, and removes itself when done. */
export function PaperConfetti() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setOn(false), RAIN_MS + 100);
    return () => clearTimeout(id);
  }, []);
  if (!on) return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden [perspective:600px]">
      {PAPER.map((p, i) => (
        <span
          key={i}
          className="anim-paper absolute -top-6 rounded-[1px]"
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.h,
            background: p.c,
            animationDuration: `${p.dur}ms`,
            animationDelay: `${p.delay}ms`,
            ["--sway" as string]: `${p.sway}px`,
            ["--r" as string]: `${p.r}deg`,
            ["--flip" as string]: `${p.flip}deg`,
          }}
        />
      ))}
    </div>
  );
}

/** Counts from 0 up to `to` with an ease-out curve; jumps straight to `to` when `run` is false or motion is reduced. */
export function useCountUp(to: number, run: boolean, ms = 1400) {
  const [v, setV] = useState(run ? 0 : to);
  useEffect(() => {
    const dur = !run || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = dur ? Math.min(1, (now - start) / dur) : 1;
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, run, ms]);
  return v;
}
