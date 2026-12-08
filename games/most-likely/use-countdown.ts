"use client";

import { useEffect, useState } from "react";

/**
 * Smooth local countdown. The server sends `remainingMs` (a duration) on every sync;
 * between syncs we count down with the local monotonic clock.
 */
export function useCountdown(remainingMs: number, resetKey: unknown): number {
  const [left, setLeft] = useState(remainingMs);
  useEffect(() => {
    const start = performance.now();
    setLeft(remainingMs);
    const id = setInterval(() => {
      setLeft(Math.max(0, remainingMs - (performance.now() - start)));
    }, 100);
    return () => clearInterval(id);
  }, [remainingMs, resetKey]);
  return left;
}

/** True one frame after mount, so CSS transitions can animate from the initial state. */
export function useGrown(): boolean {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return grown;
}
