"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUND_URLS, soundsFor } from "./sounds";
import type { LogEntry, Variant } from "./types";

/** Plays what is new in the log (TV only): `lastEvent` would hide all but one of a burst. */
export function useGameSounds(log: readonly LogEntry[], variant: Variant): void {
  usePreloadClips(SOUND_URLS);
  // Whoever opens the TV in the middle does not hear the past.
  const seen = useRef(log.at(-1)?.seq ?? 0);
  useEffect(() => {
    for (const { seq, event } of log) {
      if (seq <= seen.current) continue;
      seen.current = seq;
      for (const clip of soundsFor(event, variant)) playClip(clip);
    }
  }, [log, variant]);
}
