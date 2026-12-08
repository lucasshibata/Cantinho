/** Shared types of the buzzer game. Safe to import (type-only) from host and controller. */

export type Phase = "get_ready" | "go" | "round_result" | "final";

/** The only input a controller can send. */
export type Input = { type: "press" };

export interface Press {
  playerId: string;
  /** Server-measured: time of arrival minus time of GO. */
  reactionMs: number;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  /** 1-based round number. */
  round: number;
  totalRounds: number;
  /** Room clock time of GO in this round, null before GO. */
  goAt: number | null;
  /** Room clock time when the `go` phase times out, null outside `go`. */
  goDeadline: number | null;
  /** Presses in arrival order, current round only. */
  presses: Press[];
  /** Players who false-started in the current round. */
  lockedOut: string[];
  /** Points of this game per player id. */
  totals: Record<string, number>;
}

export interface HostPressEntry {
  playerId: string;
  position: number;
  reactionMs: number;
  /** Points this press is worth (final once the round is over). */
  points: number;
}

export interface HostRanking {
  playerId: string;
  total: number;
  rank: number;
}

export interface HostView {
  phase: Phase;
  round: number;
  totalRounds: number;
  /** Time left to press, only during `go`. */
  remainingMs: number | null;
  presses: HostPressEntry[];
  lockedOut: string[];
  /** Connected players that haven't pressed yet (only during `go`). */
  waitingFor: string[];
  nobodyPressed: boolean;
  /** Totals sorted from best to worst. */
  ranking: HostRanking[];
}

export type PlayerStatus = "spectator" | "waiting" | "go" | "pressed" | "locked" | "missed";

export interface PlayerView {
  phase: Phase;
  round: number;
  totalRounds: number;
  status: PlayerStatus;
  /** 1-based arrival position, when pressed. */
  position: number | null;
  reactionMs: number | null;
  /** Points of this round (only meaningful in `round_result`). */
  points: number;
  total: number;
  /** Rank by total, 1-based; null for spectators. */
  rank: number | null;
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "go" }
  | { type: "false_start"; playerId: string }
  | { type: "first_press"; playerId: string }
  | { type: "round_end" };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "go" || type === "false_start" || type === "first_press" || type === "round_end";
}
