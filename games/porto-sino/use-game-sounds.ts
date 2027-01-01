"use client";

import { playCue } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { soundFor } from "./sounds";
import type { LogEntry } from "./types";

/** Gap between the sounds of a burst. */
const GAP_MS = 350;

/**
 * Plays the sounds of what is new in the log (TV only). The log, and not `lastEvent`, because a
 * play and its consequences arrive in a burst that would hide all but one.
 */
export function useGameSounds(log: readonly LogEntry[]): void {
  // Whoever opens the TV in the middle does not hear the past.
  const seen = useRef(log.at(-1)?.seq ?? 0);
  /** When (`performance.now()`) the next sound may play. */
  const freeAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const now = performance.now();
    for (const { seq, event } of log) {
      if (seq <= seen.current) continue;
      seen.current = seq;
      const cue = soundFor(event);
      if (!cue) continue;
      const at = Math.max(now, freeAt.current);
      freeAt.current = at + GAP_MS;
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        playCue(cue);
      }, at - now);
      timers.current.add(timer);
    }
  }, [log]);
  // Only on leaving: a new log must not cancel the sounds still queued.
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
}
