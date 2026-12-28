"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { ACTION_MS } from "./constants";

/** Counts down locally from the duration the server sent; `stepSeq` restarts it. */
export function TurnClock({ remainingMs, stepSeq, dark = false, className }: { remainingMs: number | null; stepSeq: number; dark?: boolean; className?: string }) {
  const [left, setLeft] = useState(remainingMs ?? ACTION_MS);
  useEffect(() => {
    if (remainingMs === null) return;
    setLeft(remainingMs);
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, remainingMs - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [remainingMs, stepSeq]);
  const seconds = Math.ceil(left / 1000);
  const late = left <= ACTION_MS / 4;
  return (
    // Keeps its room while nobody has to act.
    <div className={cn("flex items-center gap-2", remainingMs === null && "invisible", className)} role="timer" aria-label={`${seconds} segundos`}>
      <div className={cn("h-[0.55em] flex-1 overflow-hidden rounded-full", dark ? "bg-black/20" : "bg-white/20")}>
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-linear", late ? "bg-rose-600" : dark ? "bg-ink" : "bg-pop-yellow")}
          style={{ width: `${Math.min(100, (left / ACTION_MS) * 100)}%` }}
        />
      </div>
      <span className="w-[1.4em] text-right leading-none tabular-nums">{seconds}</span>
    </div>
  );
}
