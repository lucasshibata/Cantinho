"use client";

import { playClip, usePreloadClips, type SoundClip } from "@party-games/ui";
import { useCallback, useEffect, useRef } from "react";
import { SOUND_GAP_MS, soundSlot } from "./host-logic";
import { SOUND_URLS } from "./sounds";

/** Starts never closer than `SOUND_GAP_MS`. Returns the throttled player: the clips of one event go together. */
export function useGameSounds(): (clips: readonly SoundClip[], delayMs?: number) => void {
  usePreloadClips(SOUND_URLS);
  const freeAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const play = useCallback((clips: readonly SoundClip[], delayMs = 0) => {
    if (clips.length === 0) return;
    if (delayMs > 0) {
      const wait = setTimeout(() => {
        timers.current.delete(wait);
        play(clips);
      }, delayMs);
      timers.current.add(wait);
      return;
    }
    const now = performance.now();
    const at = soundSlot(now, freeAt.current);
    if (at === null) return;
    freeAt.current = at + SOUND_GAP_MS;
    const wait = (at - now) / 1000;
    for (const clip of clips) playClip({ ...clip, delay: (clip.delay ?? 0) + wait });
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  return play;
}
