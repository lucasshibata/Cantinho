"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { TURN_MS } from "./constants";

/**
 * Counts down locally from the duration the server sent. The server's clock is the one that
 * matters. `resetKey` restarts it for a new turn even when the duration is the same.
 */
export function useCountdown(ms: number | null, resetKey: string | number): number | null {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms === null) return;
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, ms - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [ms, resetKey]);
  return left;
}

/** Time bar of the turn, with the seconds; red in the last third. */
export function TurnClock({
  remainingMs,
  turnSeq,
  totalMs = TURN_MS,
  onYellow = false,
  className,
}: {
  remainingMs: number | null;
  /** Restarts the bar. */
  turnSeq: number | string;
  /** Full bar. */
  totalMs?: number;
  /** Dark bar and text, to be seen on the yellow of "my turn". */
  onYellow?: boolean;
  className?: string;
}) {
  const left = useCountdown(remainingMs, turnSeq);
  if (left === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= totalMs / 3;
  return (
    <div className={cn("flex items-center gap-2 font-black", className)} role="timer" aria-label={`${seconds} segundos`}>
      <div className="h-[0.6em] flex-1 overflow-hidden rounded-full bg-black/30">
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-linear", late ? "bg-rose-600" : onYellow ? "bg-ink" : "bg-pop-yellow")}
          style={{ width: `${Math.min(100, (left / totalMs) * 100)}%` }}
        />
      </div>
      <span className={cn("w-[1.6em] text-right leading-none tabular-nums", late && (onYellow ? "text-rose-700" : "text-rose-300"))}>{seconds}</span>
    </div>
  );
}
