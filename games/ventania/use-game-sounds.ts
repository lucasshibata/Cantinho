"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUND_URLS, soundsFor } from "./sounds";
import { isGameEvent } from "./types";

/** Plays the sounds of each new event; consequences sent in the same burst wait for their turn. */
export function useGameSounds(lastEvent: { key: number; event: unknown } | null): void {
  usePreloadClips(SOUND_URLS);
  const seen = useRef<number | null>(null);
  /** When (`performance.now()`) the next consequence may sound. */
  const freeAt = useRef(0);
  useEffect(() => {
    if (!lastEvent || seen.current === lastEvent.key) return;
    seen.current = lastEvent.key;
    if (!isGameEvent(lastEvent.event)) return;
    const now = performance.now();
    const plan = soundsFor(lastEvent.event, Math.max(0, freeAt.current - now) / 1000);
    freeAt.current = Math.max(freeAt.current, now + plan.hold * 1000);
    for (const clip of plan.clips) playClip(clip);
  }, [lastEvent]);
}
