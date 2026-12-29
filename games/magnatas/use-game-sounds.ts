"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUNDS, SOUND_URLS, isInstant, rollSounds, soundsFor, type SoundSnapshot } from "./sounds";
import type { HostView } from "./types";
import type { Walk } from "./use-walk";

/** Silence between two sounds in a row, in seconds. */
const GAP = 0.08;

/**
 * TV only. `view` is the newest state (the dice are thrown at once) and `shown` the one on the
 * screen, which waits for the dice and for the pawn. Nothing sounds on mount.
 */
export function useGameSounds(view: HostView, shown: HostView, walk: Walk): void {
  usePreloadClips(SOUND_URLS);

  const rolled = useRef(view.rollSeq);
  useEffect(() => {
    if (rolled.current === view.rollSeq) return;
    rolled.current = view.rollSeq;
    rollSounds(view.dice).forEach(playClip);
  }, [view.rollSeq, view.dice]);

  // The tap is heard when the pawn reaches each space, not when it leaves the previous one.
  const { motion } = view;
  const stepping = walk.walking && motion !== null && !motion.jump && walk.position !== motion.from;
  useEffect(() => {
    if (stepping) playClip({ ...SOUNDS.step, delay: walk.stepMs / 1000 });
  }, [stepping, walk.position, walk.stepMs]);

  const before = useRef<SoundSnapshot | null>(null);
  /** When (`performance.now()`) the previous sounds end. */
  const freeAt = useRef(0);
  useEffect(() => {
    const now: SoundSnapshot = {
      logSeq: shown.log.at(-1)?.seq ?? 0,
      turnId: shown.turnId,
      phase: shown.phase,
      price: shown.auction?.price ?? 0,
      pieces: shown.seats.filter((s) => s.token !== null).length,
    };
    const sounds = before.current ? soundsFor(before.current, now, shown.log) : [];
    before.current = now;
    for (const sound of sounds) {
      if (isInstant(sound)) {
        playClip(sound);
        continue;
      }
      const at = performance.now();
      const delay = Math.max(0, freeAt.current - at) / 1000;
      playClip({ ...sound, delay });
      freeAt.current = at + (delay + sound.length + GAP) * 1000;
    }
  }, [shown]);
}
