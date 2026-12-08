"use client";

import { useEffect, useState } from "react";

/**
 * Smooth local countdown. The server sends `remainingMs` (a duration) on every sync;
 * between syncs we count down with the local monotonic clock.
 */
export function useCountdown(remainingMs: number | null, resetKey: unknown): number | null {
  const [left, setLeft] = useState(remainingMs);
  useEffect(() => {
    if (remainingMs === null) {
      setLeft(null);
      return;
    }
    const start = performance.now();
    setLeft(remainingMs);
    const id = setInterval(() => {
      setLeft(Math.max(0, remainingMs - (performance.now() - start)));
    }, 200);
    return () => clearInterval(id);
  }, [remainingMs, resetKey]);
  return left;
}
