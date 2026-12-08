/** Shared types of the balloon pump game. Safe to import (type-only) from host and controller. */

export type Phase = "ready" | "playing" | "final";

/**
 * The only input: one pump stroke, detected on the phone by its motion sensors
 * (or a tap when the phone has none). The server decides what a stroke is worth.
 */
export type Input = { type: "pump" };

export interface PlayerProgress {
  /** Strokes into the current balloon. */
  pumps: number;
  /** Strokes needed to pop the current balloon. */
  needed: number;
  /** Balloons popped this round. */
  popped: number;
  /** Strokes accepted this round (host uses it to animate every stroke). */
  totalPumps: number;
  /** Room clock time of the last accepted stroke. */
  lastPumpAt: number | null;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  playerIds: string[];
  progress: Record<string, PlayerProgress>;
  /** Room clock time when the current phase ends (null in `final`). */
  phaseEndsAt: number | null;
  /** Players with the most balloons once the round is over. */
  winnerIds: string[];
}

export interface HostPlayerInfo {
  playerId: string;
  pumps: number;
  needed: number;
  popped: number;
  totalPumps: number;
}

export interface HostView {
  phase: Phase;
  /** Time left in `ready` or `playing`. */
  remainingMs: number | null;
  roundMs: number;
  players: HostPlayerInfo[];
  winnerIds: string[];
}

export type PlayerStatus = "spectator" | "ready" | "playing" | "won" | "lost";

export interface PlayerView {
  phase: Phase;
  status: PlayerStatus;
  pumps: number;
  needed: number;
  popped: number;
  /** 1-based position by balloons popped (ties share the position). */
  rank: number;
  playerCount: number;
  /** Most balloons popped by anyone else (null when playing alone). */
  bestOpponent: { playerId: string; popped: number } | null;
  remainingMs: number | null;
  winnerIds: string[];
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  { type: "pop"; playerId: string; popped: number } | { type: "game_over"; winnerIds: string[] };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "pop" || type === "game_over";
}
