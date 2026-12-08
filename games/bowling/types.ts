/** Shared types of the bowling game. Safe to import (type-only) from host and controller. */

export type Phase = "ready" | "aiming" | "rolling" | "result" | "final";

/**
 * Inputs from the phone of the player whose turn it is:
 * - `aim`: where the ball is placed on the lane (-1 .. 1), streamed while dragging;
 * - `throw`: the release. `power` and `spin` come from the swing measured on the phone
 *   (or from the on-screen fallback). The server decides what the throw knocks down.
 */
export type Input =
  { type: "aim"; x: number } | { type: "throw"; aim: number; power: number; spin: number };

export interface ThrowParams {
  /** Lateral start position, -1 (left gutter) .. 1 (right gutter). */
  aim: number;
  /** 0 (weak) .. 1 (full). */
  power: number;
  /** -1 (hooks left) .. 1 (hooks right). */
  spin: number;
}

export type ResultKind = "strike" | "spare" | "gutter" | "miss" | "pins";

export interface PlayerState {
  id: string;
  /** Pins knocked down by each roll so far, in order. */
  rolls: number[];
  /** Which of the 10 pins are up for this player's next roll (index 0 = pin 1). */
  standing: boolean[];
}

/** What the host animates for one roll. Decided by the server before the animation starts. */
export interface RollInfo extends ThrowParams {
  /** Increases with every roll: lets clients detect a new one. */
  key: number;
  playerId: string;
  /** Pins (0-based indexes) knocked down by this roll. */
  knocked: number[];
  gutter: boolean;
  /** Time the ball takes to reach the pins. */
  travelMs: number;
  /** Total animation time (travel + pins settling). */
  durationMs: number;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  players: PlayerState[];
  /** Index in `players` of whoever rolls (or just rolled). -1 before the first turn. */
  turn: number;
  /** Where the current player has placed the ball (cosmetic until they throw). */
  aim: number;
  roll: RollInfo | null;
  rollSeq: number;
  lastResult: { playerId: string; kind: ResultKind; pins: number } | null;
  /** Room clock time when the current timed phase ends. */
  phaseEndsAt: number | null;
  winnerIds: string[];
}

export interface HostPlayerInfo {
  playerId: string;
  /** Marks shown in the scorecard, one pair (or triple in frame 10) per frame. */
  marks: string[][];
  /** Running total after each frame (null while it still depends on future rolls). */
  totals: (number | null)[];
  total: number;
  done: boolean;
}

export interface HostView {
  phase: Phase;
  remainingMs: number | null;
  turnPlayerId: string | null;
  /** 1-based frame and roll of the current player. */
  frame: number;
  ball: number;
  aim: number;
  /** Pins up for the current player (before the animated roll lands). */
  standing: boolean[];
  roll: RollInfo | null;
  lastResult: State["lastResult"];
  players: HostPlayerInfo[];
  winnerIds: string[];
}

export type PlayerStatus = "spectator" | "waiting" | "turn" | "done" | "won" | "lost";

export interface PlayerView {
  phase: Phase;
  status: PlayerStatus;
  isMyTurn: boolean;
  turnPlayerId: string | null;
  frame: number;
  ball: number;
  standingCount: number;
  total: number;
  remainingMs: number | null;
  lastResult: State["lastResult"];
  winnerIds: string[];
  /** 1-based position by score (ties share it). 0 for spectators. */
  rank: number;
  playerCount: number;
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "roll"; playerId: string }
  | { type: "result"; playerId: string; kind: ResultKind; pins: number }
  | { type: "game_over"; winnerIds: string[] };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "roll" || type === "result" || type === "game_over";
}
