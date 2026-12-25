import type { Bracket, MatchRef } from "./bracket";
import type { Mode, Settings } from "./settings";

/** Shared types of the elemental cards game. Safe to import (type-only) from host and controller. */

export type Element = "fire" | "water" | "ice";

export interface Card {
  /** `<element>-<value>`, unique inside a hand. */
  id: string;
  element: Element;
  value: number;
}

/**
 * `setup`: the TV or the VIP picks the settings. `bracket`: tournament only, shows the bracket
 * before each fight. `choosing`/`reveal`: a round of the current fight.
 */
export type Phase = "setup" | "bracket" | "choosing" | "reveal" | "final";

export type Input =
  | { type: "play"; cardId: string }
  /** Tournament: who the sender thinks will win the current fight (can be changed). */
  | { type: "guess"; playerId: string }
  /** TV or VIP only: change settings and start (`setup`), call the next fight (`bracket`). */
  | { type: "configure"; settings: Partial<Settings> }
  | { type: "start" }
  | { type: "next_fight" };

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
  settings: Settings;
  /** Everyone at the table, in a stable order. */
  participantIds: string[];
  /** Participants who left for good: they lose by walkover. */
  removedIds: string[];
  /** Tournament only, from the start on. */
  bracket: Bracket | null;
  current: MatchRef | null;
  /** Counts the fights: rounds restart at 1 in each one. */
  fight: number;
  /** Last finished fight (tournament). */
  lastFight: FightResult | null;
  championId: string | null;
  /** Who each spectator thinks will win the current fight. */
  guesses: Record<string, string>;
  /** Right guesses so far. */
  guessHits: Record<string, number>;
  /** Rounds of the current fight ("best of"). */
  bestOf: number;
  /** 1-based round number of the current fight. */
  round: number;
  /** The two fighters of the current (or next) fight. */
  playerIds: string[];
  /** Cards still in each hand. Secret: never sent to the other player. */
  hands: Record<string, Card[]>;
  /** Each player's own shuffled draw pile; the hand is refilled from it. Secret. */
  decks: Record<string, Card[]>;
  /** Card picked this round per player id (secret until the reveal). */
  chosen: Record<string, string>;
  /** Room clock time when `choosing` or `bracket` times out, else null. */
  deadline: number | null;
  /** Finished rounds of the current fight, oldest first. */
  history: RoundRecord[];
  /** Rounds won per player id. */
  wins: Record<string, number>;
}

export interface FightResult {
  winnerId: string;
  loserId: string;
  /** Rounds won by the winner and by the loser; null on a walkover. */
  score: [number, number] | null;
}

export interface GuessCount {
  playerId: string;
  hits: number;
}

export interface HostPlayerInfo {
  playerId: string;
  wins: number;
  /** Has picked a card this round (the card itself stays secret). */
  hasChosen: boolean;
  cardsLeft: number;
  /** Elements in the hand, sorted (only with `openElements`). */
  elements: Element[] | null;
}

export interface HostView {
  phase: Phase;
  settings: Settings;
  participantIds: string[];
  bracket: Bracket | null;
  current: MatchRef | null;
  fight: number;
  lastFight: FightResult | null;
  /** Guess of each spectator for the current fight. */
  guesses: { playerId: string; targetId: string }[];
  /** Best guessers, most hits first; only in `final`. */
  topGuessers: GuessCount[];
  bestOf: number;
  round: number;
  /** Time left to choose, or until the next fight. */
  remainingMs: number | null;
  players: HostPlayerInfo[];
  /** Round being shown; only during `reveal`. */
  reveal: RoundRecord | null;
  /** Finished rounds (including the one in `reveal`). */
  history: RoundRecord[];
  /** Winner of the duel or of the tournament; only in `final`. */
  championId: string | null;
}

export type PlayerStatus = "spectator" | "choosing" | "waiting" | "reveal" | "final";
export type Outcome = "win" | "lose" | "draw";

export interface PlayerView {
  phase: Phase;
  mode: Mode;
  /** Only in `setup`: null for whoever can't change it. */
  setup: { settings: Settings; participantIds: string[] } | null;
  /** May call the next fight now (VIP, in `bracket`). */
  canCallFight: boolean;
  fight: number;
  /** "Semifinal"...; null in a duel. */
  stage: string | null;
  /** The two fighters and their round wins. */
  fighters: { playerId: string; wins: number }[];
  lastFight: FightResult | null;
  /** Round being shown, for everyone (the TV shows it too); only during `reveal`. */
  roundReveal: RoundRecord | null;
  canGuess: boolean;
  myGuess: string | null;
  guessHits: number;
  /** Tournament: still has a fight ahead (or is in one). */
  nextFight: { stage: string; opponentId: string | null } | null;
  /** Tournament: where the player ended up ("Campeão", "Caiu na semifinal"); null while in. */
  placement: string | null;
  bestOf: number;
  round: number;
  /** `spectator` = not one of the two fighters right now. */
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
  /** Elements in the opponent's hand, sorted (only with `openElements`). */
  opponentElements: Element[] | null;
  /** Outcome of each finished round from this player's point of view. */
  outcomes: Outcome[];
  /** Round being shown; only during `reveal`. */
  reveal: {
    myCard: Card;
    opponentCard: Card;
    outcome: Outcome;
    reason: Reason;
  } | null;
  /** Result of the duel; only in `final`, for the two duelists. */
  finalOutcome: "win" | "lose" | null;
}

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "card_played"; playerId: string }
  | { type: "bracket" }
  | { type: "reveal"; winnerId: string | null }
  | { type: "game_over"; winnerIds: string[] };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "card_played" || type === "bracket" || type === "reveal" || type === "game_over";
}
