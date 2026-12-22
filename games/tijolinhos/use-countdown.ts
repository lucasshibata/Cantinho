"use client";

import { useEffect, useState } from "react";

/** Remaining ms counted down locally between server syncs. */
export function useCountdown(remainingMs: number | null, seq: number | null): number | null {
  const [now, setNow] = useState(() => performance.now());
  const [base, setBase] = useState(() => performance.now());
  useEffect(() => {
    setBase(performance.now());
    setNow(performance.now());
    if (remainingMs === null) return;
    const id = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(id);
  }, [remainingMs, seq]);
  return remainingMs === null ? null : Math.max(0, remainingMs - (now - base));
}
