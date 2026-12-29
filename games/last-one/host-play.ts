import { useEffect, useRef, useState } from "react";
import { moodFor, type Mood } from "./art";
import type { Card, Color, HostView, LogEntry } from "./types";

/*
 * What the TV shows of a play that has just happened: the card that leaves the seat, the pose of
 * the mascot and, at the end of a round, the last play before the result. Only looks: the state
 * on the screen is always the server's.
 */

/** The card waits a little over the seat, then goes to the table. */
export const FLY_MS = 950;
/** The card is on the table (the end of the animation only settles it). */
export const LAND_MS = FLY_MS * 0.85;
const MOOD_MS = 2_600;
/** The winning play stays on the table this long before the result. */
export const LAST_PLAY_MS = 1_900;

/* Seats sit on an ellipse, in turn order (clockwise), starting at the bottom. % of the arena. */
const SEAT_RX = 42;
const SEAT_RY = 40;

/** Position of a seat from the center of the arena, in % of its width and height. */
export function seatOffset(index: number, count: number): { x: number; y: number } {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count);
  return { x: SEAT_RX * Math.cos(angle), y: SEAT_RY * Math.sin(angle) };
}

export interface Play {
  seq: number;
  playerId: string;
  card: Card;
}

/** The last play that arrived after `since`. */
export function latestPlay(log: readonly LogEntry[], since: number): Play | null {
  for (const { seq, event } of [...log].reverse()) {
    if (seq <= since) return null;
    if (event.type === "played") return { seq, playerId: event.playerId, card: event.card };
  }
  return null;
}

export interface Discard {
  top: Card;
  /** Who played `top`; null for the first card of a round, or if the TV opened later. */
  play: Play | null;
  /** What `top` covers, seen while it is still in the air. */
  under: { card: Card; color: Color } | null;
}

/** The discard pile as the TV draws it. */
export function useDiscard(view: HostView): Discard | null {
  const lastSeq = view.log.at(-1)?.seq ?? 0;
  const [seen, setSeen] = useState<{ seq: number; color: Color; discard: Discard | null }>({
    seq: lastSeq,
    color: view.activeColor,
    discard: view.top && { top: view.top, play: null, under: null },
  });
  const { top } = view;
  const old = seen.discard;
  if (seen.seq === lastSeq && old?.top.id === top?.id) return old;

  // Derived state: adjusted while rendering, so the new card never shows up on the table first.
  const play = latestPlay(view.log, seen.seq);
  const mine = play !== null && play.card.id === top?.id;
  let discard: Discard | null = null;
  if (top && mine) discard = { top, play, under: old && { card: old.top, color: seen.color } };
  else if (top) discard = old?.top.id === top.id ? old : { top, play: null, under: null };
  setSeen({ seq: lastSeq, color: view.activeColor, discard });
  return discard;
}

/** `delayMs`: the word waits for the card that caused it to land. */
type TimedMood = Mood & { key: number; delayMs: number };

/** Pose and word for what has just happened, for a moment. */
export function useMood(log: readonly LogEntry[]): TimedMood | null {
  const lastSeq = log.at(-1)?.seq ?? 0;
  const seen = useRef(lastSeq);
  const [mood, setMood] = useState<TimedMood | null>(null);
  useEffect(() => {
    const fresh = log.filter((l) => l.seq > seen.current).map((l) => l.event);
    seen.current = lastSeq;
    const next = moodFor(fresh);
    if (next) setMood({ ...next, key: lastSeq, delayMs: fresh.some((e) => e.type === "played") ? LAND_MS : 0 });
  }, [log, lastSeq]);
  // Own timer per mood: later events must not cancel it.
  const key = mood?.key ?? null;
  useEffect(() => {
    if (key === null) return;
    const timer = setTimeout(() => setMood(null), MOOD_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return mood;
}

/** True while the table should stay on the screen: playing, and for the last play of a round. */
export function useShowTable(phase: HostView["phase"]): boolean {
  const playing = phase === "playing";
  const [held, setHeld] = useState(playing);
  useEffect(() => {
    if (playing) {
      setHeld(true);
      return;
    }
    const timer = setTimeout(() => setHeld(false), LAST_PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing]);
  return playing || (held && phase !== "setup");
}
