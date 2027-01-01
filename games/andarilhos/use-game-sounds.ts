"use client";

import { playCue, useEventSound } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { STEP_CUE, eventCue, outcomeCue } from "./sounds";
import { isGameEvent, type HostView } from "./types";

/** Calls `play` when `key` changes, never on mount. */
function useChange(key: number, play: () => void): void {
  const last = useRef(key);
  const latest = useRef(play);
  latest.current = play;
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    latest.current();
  }, [key]);
}

/** TV only. No music yet: a background loop would go here with `useLoopClip`. */
export function useGameSounds(view: HostView, lastEvent: { key: number; event: unknown } | null, step: number): void {
  useEventSound(lastEvent, (event) => (isGameEvent(event) ? eventCue(event) : null));
  useChange(step, () => {
    if (step > 0) playCue(STEP_CUE);
  });
  const shown = view.phase === "show" ? view.outcome : null;
  useChange(shown?.seq ?? -1, () => {
    if (shown) playCue(outcomeCue(shown));
  });
}
