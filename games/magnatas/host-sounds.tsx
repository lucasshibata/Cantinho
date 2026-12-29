"use client";

import { playCue } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { cueFor, type SoundSnapshot } from "./host-logic";
import type { HostView } from "./types";

/** Temporary synthesized sounds, until the recorded ones exist. Nothing on mount. */
export function useHostSounds(shown: HostView, rollSeq: number): void {
  const before = useRef<SoundSnapshot | null>(null);
  useEffect(() => {
    const now: SoundSnapshot = {
      logSeq: shown.log.at(-1)?.seq ?? 0,
      rollSeq,
      turnId: shown.turnId,
      phase: shown.phase,
      price: shown.auction?.price ?? 0,
    };
    const cue = before.current && cueFor(before.current, now, shown.log);
    before.current = now;
    if (cue) playCue(cue);
  }, [shown, rollSeq]);
}
