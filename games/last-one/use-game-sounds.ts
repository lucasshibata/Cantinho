"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUND_URLS, soundsFor } from "./sounds";
import type { LogEntry } from "./types";

/**
 * Plays the sounds of what is new in the log (TV only). The log, and not `lastEvent`, because a
 * play and its consequences arrive in a burst that would hide all but one.
 */
export function useGameSounds(log: readonly LogEntry[]): void {
  usePreloadClips(SOUND_URLS);
  // Whoever opens the TV in the middle does not hear the past.
  const seen = useRef(log.at(-1)?.seq ?? 0);
  /** When (`performance.now()`) the next consequence may sound. */
  const freeAt = useRef(0);
  useEffect(() => {
    const now = performance.now();
    for (const { seq, event } of log) {
      if (seq <= seen.current) continue;
      seen.current = seq;
      const plan = soundsFor(event, Math.max(0, freeAt.current - now) / 1000);
      freeAt.current = Math.max(freeAt.current, now + plan.hold * 1000);
      for (const clip of plan.clips) playClip(clip);
    }
  }, [log]);
}
