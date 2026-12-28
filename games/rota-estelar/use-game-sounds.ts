"use client";

import { playCue, type SoundCue } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { PLANET, PORTAL } from "./board";
import type { HostView, Outcome } from "./types";
import type { Flight } from "./use-flight";

/** The result of a move, heard when the ship lands. */
export function soundFor(outcome: Outcome): SoundCue | null {
  const { move } = outcome;
  if (outcome.kind === "third_six") return "wrong";
  if (!move) return "tap";
  if (outcome.finished) return "win";
  if (move.captured.length > 0) return "zap";
  if (move.to === PORTAL) return "warp";
  if (move.from === PLANET) return "launch";
  return null;
}

/** Calls `play` when `key` changes, never on mount. */
function useChange(key: string | number, play: () => void): void {
  const last = useRef(key);
  const latest = useRef(play);
  latest.current = play;
  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    latest.current();
  }, [key]);
}

/** TV only. Follows the animation, not the server: the server is always a few squares ahead. */
export function useGameSounds(view: HostView, flight: Flight): void {
  const seq = view.outcome?.seq ?? 0;
  useChange(view.rollSeq, () => playCue("roll"));
  useChange(`${seq}:${flight.step}`, () => {
    if (flight.moving && flight.step > 0) playCue("bounce");
  });
  useChange(flight.landed ? seq : -1, () => {
    const cue = flight.landed && view.outcome ? soundFor(view.outcome) : null;
    if (cue) playCue(cue);
  });
}
