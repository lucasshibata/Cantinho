"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { strings } from "@/lib/strings";

/** A new snapshot only moves the local deadline when it disagrees by more than this. */
const RESYNC_TOLERANCE_MS = 400;
const TICK_MS = 200;

/**
 * Whole seconds until the server's deadline, on the local clock. Realtime games send a snapshot
 * ~30 times a second: small network jitter must not move the deadline (the number would flicker).
 * State only changes inside the interval callback (no setState during effects or render).
 */
function useSecondsLeft(remainingMs: number | null): number | null {
  const deadline = useRef<number | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (remainingMs === null) {
      deadline.current = null;
      return;
    }
    const next = performance.now() + remainingMs;
    const current = deadline.current;
    if (current === null || Math.abs(current - next) > RESYNC_TOLERANCE_MS) deadline.current = next;
  }, [remainingMs]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const at = deadline.current;
      setSeconds(at === null ? null : Math.max(0, Math.ceil((at - performance.now()) / 1000)));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  return remainingMs === null ? null : seconds;
}

interface ScoreboardCountdownProps {
  /** `snapshot.scoreboardInMs`: null hides the countdown. */
  remainingMs: number | null;
  /** `tv` is the big corner badge on the host; `phone` the slim pill on the controller. */
  size: "tv" | "phone";
}

/** Counts down to the room scoreboard while a game's final screen is up. */
export function ScoreboardCountdown({ remainingMs, size }: ScoreboardCountdownProps) {
  const seconds = useSecondsLeft(remainingMs);
  if (seconds === null) return null;
  const tv = size === "tv";

  return (
    <div
      role="timer"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed z-40 flex items-center rounded-full bg-ink-2/90 font-extrabold text-white ring-2 ring-pop-yellow backdrop-blur",
        tv
          ? "bottom-[2rem] right-[2rem] gap-[0.9rem] py-[0.6rem] pl-[1.4rem] pr-[0.6rem] text-[1.6rem]"
          : "left-1/2 top-[max(0.5rem,env(safe-area-inset-top))] -translate-x-1/2 gap-2 py-1 pl-3 pr-1 text-sm",
      )}
    >
      <Icon name="timer" className="text-pop-yellow" />
      <span>{strings.host.scoreboardCountdown}</span>
      <span
        key={seconds}
        className={cn(
          "grid place-items-center rounded-full bg-pop-yellow tabular-nums text-ink animate-pop-in",
          tv ? "size-[3.2rem] text-[2rem]" : "size-8 text-lg",
        )}
      >
        {seconds}
      </span>
    </div>
  );
}
