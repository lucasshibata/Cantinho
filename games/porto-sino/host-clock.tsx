"use client";

import { cn } from "@party-games/ui";
import { ART } from "./art";
import { Picture } from "./look";
import { useCountdown } from "./turn-clock";
import type { HostView } from "./types";

/** Big time bar of the TV, with the seconds; frozen while the match is paused. */
export function HostClock({ view, className }: { view: HostView; className?: string }) {
  const { clock } = view;
  const left = useCountdown(clock?.remainingMs ?? null, clock?.seq ?? 0, view.paused !== null);
  if (!clock || left === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= clock.totalMs / 3;
  return (
    <div className={cn("flex w-full items-center gap-[0.8em]", className)} role="timer" aria-label={`${seconds} segundos`}>
      <Picture src={ART.hourglass} className="h-[2.4em]" />
      <div className="h-[1.1em] flex-1 overflow-hidden rounded-full bg-black/40">
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-linear", late ? "bg-rose-500" : "bg-pop-yellow")}
          style={{ width: `${Math.min(100, (left / clock.totalMs) * 100)}%` }}
        />
      </div>
      <span className={cn("w-[1.4em] text-right text-[2.4em] leading-none tabular-nums", late && "text-rose-300")}>{seconds}</span>
    </div>
  );
}
