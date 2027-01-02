"use client";

import { playClip, useEventSound, useLoopClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { AMBIENCE, SOUNDS, SOUND_URLS, eventSound, outcomeSounds } from "./sounds";
import { isGameEvent, type HostView } from "./types";

/** Calls `play` when `key` changes, never on mount. */
function useChange<K extends string | number>(key: K, play: (previous: K) => void): void {
  const last = useRef(key);
  const latest = useRef(play);
  latest.current = play;
  useEffect(() => {
    const previous = last.current;
    if (previous === key) return;
    last.current = key;
    latest.current(previous);
  }, [key]);
}

/** TV only. `step`: spaces the piece has already walked on the screen. */
export function useGameSounds(view: HostView, lastEvent: { key: number; event: unknown } | null, step: number): void {
  const { phase, decision, outcome } = view;
  usePreloadClips(SOUND_URLS);
  useLoopClip(AMBIENCE, phase !== "final");
  useEventSound(lastEvent, (event) => (isGameEvent(event) ? eventSound(event) : null));
  useChange(step, () => {
    if (step > 0) playClip(SOUNDS.step);
  });
  useChange(`${phase}:${view.stepSeq}`, (previous) => {
    // The first turn starts together with the journey, which has its own sound.
    if (phase === "move" && !previous.startsWith("pick")) playClip(SOUNDS.turn);
    if (phase === "decide" && decision?.kind === "meal") playClip(SOUNDS.inn);
  });
  const shown = phase === "show" ? outcome : null;
  useChange(shown?.seq ?? -1, () => {
    if (shown) outcomeSounds(shown).forEach(playClip);
  });
}
