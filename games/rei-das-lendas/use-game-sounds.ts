"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUND_URLS, phoneSoundsFor, soundsFor } from "./sounds";
import { isGameEvent } from "./types";

/**
 * Plays the sounds of each new event; consequences sent in the same burst wait for their turn.
 * On the TV everything sounds; on a phone (`me`) only what concerns its player.
 */
export function useGameSounds(
  lastEvent: { key: number; event: unknown } | null,
  me?: string,
): void {
  usePreloadClips(SOUND_URLS);
  const seen = useRef<number | null>(null);
  /** When (`performance.now()`) the next consequence may sound. */
  const freeAt = useRef(0);
  useEffect(() => {
    if (!lastEvent || seen.current === lastEvent.key) return;
    seen.current = lastEvent.key;
    if (!isGameEvent(lastEvent.event)) return;
    const now = performance.now();
    const wait = Math.max(0, freeAt.current - now) / 1000;
    const plan =
      me === undefined
        ? soundsFor(lastEvent.event, wait)
        : phoneSoundsFor(lastEvent.event, me, wait);
    // Never earlier than what is already waiting (e.g. a pick while something else plays).
    freeAt.current = Math.max(freeAt.current, now + plan.hold * 1000);
    for (const clip of plan.clips) playClip(clip);
  }, [lastEvent, me]);
}
