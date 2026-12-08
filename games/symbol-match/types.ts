/** Shared types of the symbol match game. Safe to import (type-only) from host and controller. */

export type Phase = "ready" | "playing" | "final";

/** The only input a controller can send: "this symbol is on both cards". */
export type Input = {
  type: "pick";
  symbol: number;
  /** `State.seq` the player was looking at, so taps on an outdated center card are ignored. */
  seq: number;
};

/** A card as sent to clients: `id` is stable and seeds the visual layout. */
export interface CardData {
  id: number;
  symbols: number[];
}

export interface LastMatch {
  playerId: string;
  symbol: number;
  seq: number;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  playerIds: string[];
  /** Card ids still in each pile. Index 0 is the top card. Secret from other players. */
  piles: Record<string, number[]>;
  pileSize: number;
  /** Card id on the center pile. */
  center: number;
  /** Increments every time the center card changes. */
  seq: number;
  /** Room clock time until which a player is locked out after a wrong pick. */
  lockedUntil: Record<string, number>;
  /** Cards each player has placed on the center. */
  played: Record<string, number>;
  lastMatch: LastMatch | null;
  winnerId: string | null;
  /** Room clock time when `ready` ends, null otherwise. */
  readyUntil: number | null;
}

export interface HostPlayerInfo {
  playerId: string;
  cardsLeft: number;
  lockedOut: boolean;
}

export interface HostView {
  phase: Phase;
  center: CardData | null;
  pileSize: number;
  players: HostPlayerInfo[];
  lastMatch: LastMatch | null;
  winnerId: string | null;
  /** Time left in `ready`. */
  remainingMs: number | null;
}

export type PlayerStatus = "spectator" | "ready" | "playing" | "locked" | "won" | "lost";

export interface PlayerView {
  phase: Phase;
  status: PlayerStatus;
  center: CardData | null;
  /** Seq to echo back in the input. */
  seq: number;
  /** Own top card (own only). Null for spectators and once the pile is empty. */
  myCard: CardData | null;
  cardsLeft: number;
  pileSize: number;
  /** Remaining lockout after a wrong pick. */
  lockedMs: number;
  remainingMs: number | null;
  opponents: { playerId: string; cardsLeft: number }[];
  lastMatch: LastMatch | null;
  winnerId: string | null;
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "match"; playerId: string; symbol: number }
  | { type: "wrong"; playerId: string }
  | { type: "game_over"; winnerId: string | null };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "match" || type === "wrong" || type === "game_over";
}
