import type { Cancel } from "@party-games/game-sdk";

/** Time source and timers used by a game session. Injectable so tests can control time. */
export interface Timers {
  /** Monotonic milliseconds. */
  now(): number;
  setTimeout(callback: () => void, ms: number): Cancel;
  setInterval(callback: () => void, ms: number): Cancel;
}

/** Real timers backed by Node. */
export function createNodeTimers(): Timers {
  const origin = performance.now();
  return {
    now: () => performance.now() - origin,
    setTimeout(callback, ms) {
      const handle = setTimeout(callback, Math.max(0, ms));
      return () => clearTimeout(handle);
    },
    setInterval(callback, ms) {
      const handle = setInterval(callback, Math.max(1, ms));
      return () => clearInterval(handle);
    },
  };
}
