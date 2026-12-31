"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { HostView } from "./types";

/**
 * Sounds of the TV: what is new in the log (`lastEvent` loses events that come in a burst), a
 * cue at each new turn and the suspense of each street when everybody is all-in.
 */
export function useGameSounds(view: HostView): void {
  usePreloadClips(SOUND_URLS);
  const { log, turnId, turnSeq, runout, phase } = view;
  // Whoever opens the TV in the middle does not hear the past.
  const heard = useRef(log.at(-1)?.seq ?? 0);
  useEffect(() => {
    const fresh = log.filter((entry) => entry.seq > heard.current);
    heard.current = log.at(-1)?.seq ?? heard.current;
    for (const clip of soundsFor(fresh.map((entry) => entry.event))) playClip(clip);
  }, [log]);

  const lastTurn = useRef(turnSeq);
  useEffect(() => {
    if (!turnId || lastTurn.current === turnSeq) return;
    lastTurn.current = turnSeq;
    // After the sound of the previous player's action.
    playClip({ ...SOUNDS.turn, delay: 0.45, channel: "turn" });
  }, [turnId, turnSeq]);

  const cards = view.board.length;
  const tense = useRef(cards);
  useEffect(() => {
    // The `runout` event already plays it before the first street.
    if (runout && phase === "hand" && cards > tense.current && cards < 5)
      playClip({ ...SOUNDS.suspense, delay: 0.7 });
    tense.current = cards;
  }, [runout, phase, cards]);
}
