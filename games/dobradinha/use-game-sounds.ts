"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUND_URLS, soundFor } from "./sounds";
import { isGameEvent } from "./types";

/** Plays the sound of each new event (TV only); consequences sent in the same burst wait their turn. */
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
    const { clip, hold } = soundFor(lastEvent.event, Math.max(0, freeAt.current - now) / 1000);
    freeAt.current = now + hold * 1000;
    if (clip) playClip(clip);
  }, [lastEvent]);
}
