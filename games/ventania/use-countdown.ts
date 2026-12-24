"use client";

import { useEffect, useState } from "react";

/**
 * Remaining ms counted down locally between server syncs. `null` = no clock. `seq` restarts the
 * count when a new clock has the same length; a paused clock stays still.
 */
export function useCountdown(
  remainingMs: number | null,
  seq: number | null = null,
  paused = false,
): number | null {
  const [clock, setClock] = useState({ base: 0, now: 0 });
  useEffect(() => {
    const base = performance.now();
    setClock({ base, now: base });
    if (remainingMs === null || paused) return;
    const id = setInterval(() => setClock({ base, now: performance.now() }), 200);
    return () => clearInterval(id);
  }, [remainingMs, seq, paused]);
  return remainingMs === null ? null : Math.max(0, remainingMs - (clock.now - clock.base));
}
