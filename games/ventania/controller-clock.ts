"use client";

import { useEffect, useState } from "react";

/** Counts down from the `remainingMs` of the latest view (`source` identifies the view). */
export function useClock(remainingMs: number | null, source: object): number | null {
  const [tick, setTick] = useState<{ source: object; left: number } | null>(null);

  useEffect(() => {
    if (remainingMs === null) return;
    const end = Date.now() + remainingMs;
    const timer = setInterval(() => setTick({ source, left: Math.max(0, end - Date.now()) }), 250);
    return () => clearInterval(timer);
  }, [remainingMs, source]);

  if (remainingMs === null) return null;
  return tick?.source === source ? tick.left : remainingMs;
}
