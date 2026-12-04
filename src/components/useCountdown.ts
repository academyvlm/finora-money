"use client";

import { useEffect, useState } from "react";

/** Seconds left until a resend is allowed. Call start(30) after sending. */
export function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return { left, start: setLeft };
}
