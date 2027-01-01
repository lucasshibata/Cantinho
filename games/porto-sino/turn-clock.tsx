"use client";

import { useEffect, useState } from "react";

/**
 * Counts down locally from the duration the server sent (the server's clock is the one that
 * matters). `resetKey` restarts it even when the duration is the same; `paused` freezes it.
 */
export function useCountdown(ms: number | null, resetKey: string | number, paused = false): number | null {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms === null || paused) return;
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, ms - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [ms, resetKey, paused]);
  return left;
}
