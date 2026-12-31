"use client";

import { playCue, type SoundCue } from "@party-games/ui";
import { useCallback, useEffect, useRef } from "react";
import { SOUND_GAP_MS, hitCount, soundSlot } from "./host-logic";
import type { LogEntry } from "./types";

/** The cue of an event; null for silence. */
export function cueFor(e: LogEntry): SoundCue | null {
  switch (e.type) {
    // When the dice land; the throw itself sounds before.
    case "attacked":
      return hitCount(e) > 0 ? "hit" : null;
    case "molotov":
    case "trapped":
      return "pins";
    case "bitten":
      return "wrong";
    case "trap_set":
      return "bounce";
    case "door_hit":
      return e.destroyed ? "strike" : "bounce";
    case "searched":
    case "event":
      return "card";
    case "zombie_card":
      // A gasp when somebody comes out of the card.
      return Object.keys(e.zombies).length > 0 ? "wrong" : "plim";
    case "picked":
    case "mission_item":
    case "sample":
    case "perk":
      return "coin";
    case "revived":
      return "plim";
    case "screamed":
    case "decoy":
    case "shouted":
    case "alarm":
    case "watched":
      return "serve";
    case "fell":
    case "died":
      return "death";
    case "rolled":
      return "bounce";
    case "leveled":
    case "research":
    case "determination":
      return "plim";
    case "turn":
      return "turn";
    case "over":
      return e.result === "won" ? "win" : "lose";
    default:
      return null;
  }
}

/** Synthesized cues, never more than one per `SOUND_GAP_MS`. Returns the throttled player. */
export function useGameSounds(): (cue: SoundCue, delayMs?: number) => void {
  const freeAt = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const play = useCallback((cue: SoundCue, delayMs = 0) => {
    if (delayMs > 0) {
      const wait = setTimeout(() => {
        timers.current.delete(wait);
        play(cue);
      }, delayMs);
      timers.current.add(wait);
      return;
    }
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

  return play;
}
