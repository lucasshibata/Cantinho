"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";

/**
 * Counts down locally from the duration the server sent (the server's clock is the one that
 * matters). `resetKey` restarts it even when the duration repeats; `frozen` (pause) holds it.
 */
export function useCountdown(
  ms: number | null,
  resetKey: string | number,
  frozen = false,
): number | null {
  const [state, setState] = useState({ ms, resetKey, left: ms });
  useEffect(() => {
    setState({ ms, resetKey, left: ms });
    if (ms === null || frozen) return;
    const start = performance.now();
    const id = setInterval(
      () => setState({ ms, resetKey, left: Math.max(0, ms - (performance.now() - start)) }),
      200,
    );
    return () => clearInterval(id);
  }, [ms, resetKey, frozen]);
  // Never the value of the previous turn, not even for one frame.
  return state.ms === ms && state.resetKey === resetKey ? state.left : ms;
}

/** Time bar of the turn with the seconds; red in the last third. Sized by the surrounding font. */
export function TurnClock({
  remainingMs,
  totalMs,
  turnSeq,
  paused = false,
  onYellow = false,
  className,
}: {
  remainingMs: number | null;
  totalMs: number;
  turnSeq: number | string;
  paused?: boolean;
  /** Dark bar and text, to be seen on a yellow background. */
  onYellow?: boolean;
  className?: string;
}) {
  const left = useCountdown(remainingMs, turnSeq, paused);
  if (left === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= totalMs / 3;
  return (
    <div
      className={cn("flex items-center gap-[0.4em]", className)}
      role="timer"
      aria-label={`${seconds} segundos`}
    >
      <div className="h-[0.6em] flex-1 overflow-hidden rounded-full bg-black/35">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 ease-linear",
            late ? "bg-rose-600" : onYellow ? "bg-ink" : "bg-pop-yellow",
          )}
          style={{ width: `${totalMs > 0 ? Math.min(100, (left / totalMs) * 100) : 0}%` }}
        />
      </div>
      <span
        className={cn(
          "min-w-[1.5em] text-right leading-none tabular-nums",
          late && (onYellow ? "text-rose-700" : "text-rose-300"),
        )}
      >
        {seconds}
      </span>
    </div>
  );
}
