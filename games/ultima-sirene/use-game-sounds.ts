"use client";

import { playCue, type SoundCue } from "@party-games/ui";
import { useCallback, useEffect, useRef } from "react";
import { LAST_CALL_MS } from "./constants";
import { SOUND_GAP_MS, soundSlot } from "./host-logic";
import type { HostView, LogEntry } from "./types";

/** The cue of an event; null for silence. */
export function cueFor(e: LogEntry): SoundCue | null {
  switch (e.type) {
    case "attacked":
      return "hit";
    case "molotov":
      return "pins";
    case "bitten":
      return "wrong";
    case "door_hit":
      return e.destroyed ? "strike" : "bounce";
    case "searched":
    case "picked":
    case "mission_item":
      return "coin";
    case "revived":
      return "plim";
    case "screamed":
    case "shouted":
    case "alarm":
      return "serve";
    case "fell":
    case "died":
      return "death";
    case "round":
      return "turn";
    case "over":
      return e.result === "won" ? "win" : "lose";
    default:
      return null;
  }
}

/** Synthesized cues, never more than one per `SOUND_GAP_MS`. Returns the throttled player. */
export function useGameSounds(
  view: Pick<HostView, "phase" | "remainingMs" | "stepSeq">,
): (cue: SoundCue) => void {
  const freeAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const play = useCallback((cue: SoundCue) => {
    const now = performance.now();
    const at = soundSlot(now, freeAt.current);
    if (at === null) return;
    freeAt.current = at + SOUND_GAP_MS;
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      playCue(cue);
    }, at - now);
    timers.current.add(timer);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const { phase, remainingMs, stepSeq } = view;
  const warned = useRef(-1);
  useEffect(() => {
    if (
      phase !== "survivors" ||
      remainingMs === null ||
      remainingMs <= LAST_CALL_MS ||
      warned.current === stepSeq
    )
      return;
    const timer = setTimeout(() => {
      warned.current = stepSeq;
      play("match");
    }, remainingMs - LAST_CALL_MS);
    return () => clearTimeout(timer);
  }, [phase, remainingMs, stepSeq, play]);

  return play;
}
