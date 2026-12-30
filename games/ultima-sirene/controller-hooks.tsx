"use client";

import { DICE_THROW_MS } from "@party-games/dice";
import { useCallback, useEffect, useRef, useState } from "react";
import { entriesAfter, lastSeq, queueNews, vibrationFor, type NewsEntry } from "./controller-logic";
import type { Input, PlayerView } from "./types";

/** Buttons unlock by themselves after this, so a lost message never traps the player. */
const UNLOCK_MS = 1_500;
/** Taps closer than this are one double tap. */
const DOUBLE_TAP_MS = 300;
/** More steps than this between two views means the phone was away: old news, no effects. */
const MISSED_STEPS = 2;

export function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function")
    navigator.vibrate(pattern);
}

export function useLockedSend(signature: string, sendInput: (input: Input) => void) {
  const [lock, setLock] = useState<string | null>(null);
  const sent = useRef<string | null>(null);
  const sentAt = useRef(-DOUBLE_TAP_MS);
  useEffect(() => {
    if (lock === null) return;
    const id = setTimeout(() => {
      sent.current = null;
      setLock(null);
    }, UNLOCK_MS);
    return () => clearTimeout(id);
  }, [lock]);
  const send = useCallback(
    (input: Input) => {
      const now = performance.now();
      if (sent.current === signature || now - sentAt.current < DOUBLE_TAP_MS) return false;
      sent.current = signature;
      sentAt.current = now;
      setLock(signature);
      sendInput(input);
      return true;
    },
    [signature, sendInput],
  );
  return { send, locked: lock === signature };
}

/**
 * Vibrations (hurt, an offer, my turn) and the queue of what to show (my attack, my cards), from what
 * is new in the log (never what was there on mount).
 */
export function useNews(view: PlayerView, meId: string) {
  const [queue, setQueue] = useState<readonly NewsEntry[]>([]);
  const seen = useRef({ seq: lastSeq(view.log), step: view.stepSeq });
  const turn = useRef(view.turn);
  const offers = useRef(new Set(view.offersToMe.map((o) => o.id)));

  useEffect(() => {
    const away = view.stepSeq - seen.current.step > MISSED_STEPS;
    const fresh = entriesAfter(view.log, seen.current.seq);
    seen.current = { seq: lastSeq(view.log), step: view.stepSeq };
    const offered = view.offersToMe.some((o) => !offers.current.has(o.id));
    offers.current = new Set(view.offersToMe.map((o) => o.id));
    const called = view.turn === meId && turn.current !== meId;
    turn.current = view.turn;
    setQueue((q) => queueNews(q, fresh, meId, away));
    if (away) return;
    const pattern = vibrationFor(fresh, meId) ?? (offered || called ? [120, 60, 120] : null);
    if (!pattern) return;
    // A wound by a shot is only felt when its dice land.
    if (fresh.some((e) => e.type === "attacked")) setTimeout(() => vibrate(pattern), DICE_THROW_MS);
    else vibrate(pattern);
  }, [view, meId]);

  const dismiss = useCallback(() => setQueue((q) => q.slice(1)), []);
  return { current: queue[0] ?? null, dismiss };
}
