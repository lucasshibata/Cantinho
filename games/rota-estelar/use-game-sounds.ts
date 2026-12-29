"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUNDS, SOUND_URLS, outcomeSounds, walkSound } from "./sounds";
import type { HostView } from "./types";
import type { Flight } from "./use-flight";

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

/** TV only. Follows the animation, not the server: the server is always a few squares ahead. */
export function useGameSounds(view: HostView, flight: Flight): void {
  usePreloadClips(SOUND_URLS);
  const { outcome, phase } = view;
  const seq = outcome?.seq ?? 0;
  useChange(phase, (previous) => {
    if (phase === "final") playClip(SOUNDS.win);
    else if (previous === "setup") playClip(SOUNDS.start);
  });
  useChange(view.rollSeq, () => playClip(SOUNDS.roll));
  useChange(`${seq}:${flight.step}`, () => {
    if (flight.moving && flight.step > 0 && outcome?.move) playClip(walkSound(outcome.move));
  });
  useChange(flight.landed ? seq : -1, () => {
    if (flight.landed && outcome) outcomeSounds(outcome, view).forEach(playClip);
  });
  useChange(view.seats.filter((s) => s.removed).length, () => {
    if (phase !== "final") playClip(SOUNDS.removed);
  });
}
