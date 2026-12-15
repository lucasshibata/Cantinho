/** Shared types of the elemental cards game. Safe to import (type-only) from host and controller. */

export type Element = "fire" | "water" | "ice";

export interface Card {
  /** `<element>-<value>`, unique inside a hand. */
  id: string;
  element: Element;
  value: number;
}

export type Phase = "choosing" | "reveal" | "final";

/** The only input a controller can send: play a card from the hand. */
export type Input = { type: "play"; cardId: string };

/** Why a round was decided. */
export type Reason = "element" | "value" | "draw";

export interface RoundPlay {
  playerId: string;
  card: Card;
  /** True when the server picked the card because the player ran out of time. */
  auto: boolean;
}

/** A finished round. `winnerId` is null on a draw. */
export interface RoundRecord {
  round: number;
  plays: RoundPlay[];
  winnerId: string | null;
  reason: Reason;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  /** 1-based round number. */
  round: number;
  totalRounds: number;
  /** Participants, in a stable order. */
  playerIds: string[];
  /** Cards still in each hand. Secret: never sent to the other player. */
  hands: Record<string, Card[]>;
  /** Each player's own shuffled draw pile; the hand is refilled from it. Secret. */
  decks: Record<string, Card[]>;
  /** Card picked this round per player id (secret until the reveal). */
  chosen: Record<string, string>;
  /** Room clock time when the choosing phase times out, null outside `choosing`. */
  deadline: number | null;
  /** Finished rounds, oldest first. */
  history: RoundRecord[];
  /** Rounds won per player id. */
  wins: Record<string, number>;
}

export interface HostPlayerInfo {
  playerId: string;
  wins: number;
  /** Has picked a card this round (the card itself stays secret). */
  hasChosen: boolean;
  cardsLeft: number;
}

export interface HostView {
  phase: Phase;
  round: number;
  totalRounds: number;
  /** Time left to choose, only during `choosing`. */
  remainingMs: number | null;
  players: HostPlayerInfo[];
  /** Round being shown; only during `reveal`. */
  reveal: RoundRecord | null;
  /** Finished rounds (including the one in `reveal`). */
  history: RoundRecord[];
  /** Winners of the whole match (empty on a tie); only in `final`. */
  winnerIds: string[];
}

export type PlayerStatus = "spectator" | "choosing" | "waiting" | "reveal" | "final";
export type Outcome = "win" | "lose" | "draw";

export interface PlayerView {
  phase: Phase;
  round: number;
  totalRounds: number;
  status: PlayerStatus;
  /** Own cards still available. Empty for spectators. */
  hand: Card[];
  /** Card already picked this round (own only). */
  chosenCardId: string | null;
  remainingMs: number | null;
  wins: number;
  opponentId: string | null;
  opponentWins: number;
  opponentHasChosen: boolean;
  /** Outcome of each finished round from this player's point of view. */
  outcomes: Outcome[];
  /** Round being shown; only during `reveal`. */
  reveal: {
    myCard: Card;
    opponentCard: Card;
    outcome: Outcome;
    reason: Reason;
  } | null;
  /** Result of the whole match; only in `final`. */
  finalOutcome: Outcome | null;
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "card_played"; playerId: string }
  | { type: "reveal"; winnerId: string | null }
  | { type: "game_over"; winnerIds: string[] };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "card_played" || type === "reveal" || type === "game_over";
}
