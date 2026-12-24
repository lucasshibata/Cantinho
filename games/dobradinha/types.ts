import type { AbsentTurn } from "@party-games/game-sdk";
/**
 * Shared contract of Dobradinha (climbing card game: play equal or higher, equal doubles).
 * Safe to import (type-only) from host and controller. Server state, inputs, views and events.
 *
 * Owned by both sides: the engine (rules.ts/server.ts) produces these shapes and the UI
 * (host.tsx/controller.tsx) only reads them. Change it only with both sides in mind.
 */

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** `number` = numbered card 2..12; the rest are specials. */
export type CardKind = "number" | "wild" | "skip" | "reverse";

export interface Card {
  /** Unique in the whole deck, e.g. `n7-2` (third 7), `wild-0`, `skip-1`, `reverse-0`. */
  id: string;
  kind: CardKind;
  /** 2..12 for numbered cards, 0 for specials. */
  value: number;
}

/** How a played group was read by the server (what the TV announces). */
export interface PlayRecord {
  playerId: string;
  /** Cards played, 1 or 2. */
  cards: Card[];
  /** Value chosen for wild cards (null when no wild was played). */
  wildValue: number | null;
  /** Value of the play before doubling (single value or pair sum); 0 for skip/reverse. */
  baseValue: number;
  /** New value in play after this play (for skip/reverse: unchanged). */
  resultValue: number;
  /** The play matched the value in play and doubled it. */
  doubled: boolean;
  /** This play opened the climb. */
  opened: boolean;
  /** Skip or reverse. */
  special: "skip" | "reverse" | null;
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export type Phase =
  /** VIP picks the match options on the phone and starts. */
  | "setup"
  /** A round is being played. */
  | "playing"
  /** Round result on screen (detailed scoring). Next round after a timer or a tap. */
  | "round_end"
  /** Match over: ranking. The room scoreboard follows after `FINAL_MS`. */
  | "final";

/**
 * Inside a turn: `act` = must play or take the pile; `refill` = already played,
 * may draw (`draw`) and then must finish (`end_turn`). With auto draw the server
 * refills and passes the turn by itself, so `refill` is never seen.
 */
export type TurnStep = "act" | "refill";

export type Direction = "cw" | "ccw";

export interface MatchOptions {
  /** Server refills hands automatically and the Forgotten card is off (for beginners). */
  autoDraw: boolean;
  /** Long match: as many rounds as players (instead of 3). */
  longMatch: boolean;
}

/** One player's line in a round result. */
export interface RoundScoreLine {
  playerId: string;
  /** Cards in the score pile at the end of the round. */
  pileCount: number;
  /** Sum of the values of those cards (specials count 0); used for tie-breaks. */
  pileValueSum: number;
  /** 1-based position by pile size, fewest cards = 1 (best). Tied players share the position. */
  position: number;
  /** Shared the position with someone. */
  tied: boolean;
  /** Points from the pile size (most cards = 1 ... fewest = N, with ties skipping). */
  positionPoints: number;
  /** -1 if holding the Forgotten card at the end of the round, else 0. */
  forgottenPenalty: number;
  /** positionPoints + forgottenPenalty. */
  total: number;
}

export interface RoundResult {
  round: number;
  lines: RoundScoreLine[];
}

export interface State {
  phase: Phase;
  options: MatchOptions;
  /** 1-based; 0 during setup. */
  round: number;
  totalRounds: number;
  /** Seat order (clockwise). Bots included. */
  seatIds: string[];
  /** Seats removed from the match (left, or removed while disconnected). Skipped for good. */
  removedIds: string[];
  /** Secret: only the owner's phone sees its hand. */
  hands: Record<string, Card[]>;
  /** Score piles, face down: only the counts are public. */
  scorePiles: Record<string, Card[]>;
  /** Draw pile (top = last element). Secret. */
  drawPile: Card[];
  /** Set aside face down for the round (2 players: 10 cards). Secret. */
  setAside: Card[];
  /** Plays of the current climb, oldest first. Empty = the current player opens a climb. */
  climb: PlayRecord[];
  /** Value in play (0 when the climb is empty or only specials were played). */
  currentValue: number;
  direction: Direction;
  /** Whose turn it is. */
  turnId: string;
  turnStep: TurnStep;
  /** Holder of the Forgotten card, null if nobody. */
  forgottenId: string | null;
  /** Match points so far, per player. */
  points: Record<string, number>;
  /** Finished rounds, oldest first. */
  results: RoundResult[];
  /** Room time when the current player dropped while on turn (null if connected). */
  waitingSince: number | null;
  /** Room time when each human dropped (continuous disconnection); cleared on return. */
  droppedAt: Record<string, number>;
  /** Dropped humans the bot brain is playing for (managed by server.ts). */
  autopilotIds: string[];
  /** Humans who came back after the autopilot played for them and have not played since. */
  autopilotNoticeIds: string[];
  /** Winners of the match (shared win possible); only in `final`. */
  winnerIds: string[];
  /** Stats for the end screen. */
  stats: MatchStats;
}

export interface MatchStats {
  /** Biggest value reached by a doubling, and who did it. */
  biggestDouble: { playerId: string; value: number } | null;
  /** Times each player took the pile. */
  pilesTaken: Record<string, number>;
}

/* ------------------------------------------------------------------ */
/* Inputs (phone -> server)                                            */
/* ------------------------------------------------------------------ */

export type Input =
  /** VIP, `setup` only. */
  | { type: "set_options"; options: MatchOptions }
  /** VIP, `setup` only: deals the first round. */
  | { type: "start" }
  /** Current player, step `act`: 1 or 2 card ids; `wildValue` 2..12 required when a wild is
   *  played alone or with another wild (with a numbered card the wild copies it). */
  | { type: "play"; cardIds: string[]; wildValue?: number }
  /** Current player, step `act`, climb not empty: takes the pile and opens the next climb. */
  | { type: "take_pile" }
  /** Current player, step `refill`: draws up to the hand limit (or until the deck runs out). */
  | { type: "draw" }
  /** Current player, step `refill`: passes the turn (without refilling = takes the Forgotten). */
  | { type: "end_turn" }
  /** Any participant, `round_end`: skip to the next round. */
  | { type: "next_round" }
  /** Any connected human: removes a human gone for `REMOVE_AFTER_MS` or more (their hand goes back to the deck). */
  | { type: "remove_player"; playerId: string };

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export interface SeatInfo {
  playerId: string;
  handCount: number;
  pileCount: number;
  points: number;
  hasForgotten: boolean;
  isTurn: boolean;
  removed: boolean;
}

/** What the TV shows: never any hand. */
export interface HostView {
  phase: Phase;
  options: MatchOptions;
  round: number;
  totalRounds: number;
  seats: SeatInfo[];
  climb: PlayRecord[];
  currentValue: number;
  direction: Direction;
  /** False with 2 players (no direction card). */
  showDirection: boolean;
  drawCount: number;
  turnId: string | null;
  turnStep: TurnStep;
  forgottenId: string | null;
  /** Dropped current player being waited on. */
  waitingForId: string | null;
  /** The dropped player on turn: ms until the autopilot plays for them (0 = it already does). */
  absent: AbsentTurn | null;
  /** Last finished round (shown in `round_end` and kept for `final`). */
  lastResult: RoundResult | null;
  /** Time left until the next round starts by itself; only in `round_end`. */
  nextRoundInMs: number | null;
  winnerIds: string[];
  stats: MatchStats;
}

/** A valid play the phone may offer (computed by the server: the UI never decides rules). */
export interface PlayOption {
  cardIds: string[];
  /** Values allowed for the wild (only when the option needs a choice), else empty. */
  wildValues: number[];
}

export interface PlayerView {
  phase: Phase;
  options: MatchOptions;
  /** Not a participant (joined mid-match or removed). */
  spectator: boolean;
  /** Can set options and start (`setup`). */
  canConfigure: boolean;
  round: number;
  totalRounds: number;
  hand: Card[];
  handLimit: number;
  currentValue: number;
  climbOpen: boolean;
  direction: Direction;
  drawCount: number;
  myTurn: boolean;
  turnId: string | null;
  turnStep: TurnStep;
  /** Every valid play right now (singles and pairs). Empty when not my turn. */
  playOptions: PlayOption[];
  canTakePile: boolean;
  canDraw: boolean;
  canEndTurn: boolean;
  /** Finishing now would give me the Forgotten card. */
  endTurnForgets: boolean;
  myPileCount: number;
  myPoints: number;
  hasForgotten: boolean;
  waitingForId: string | null;
  /** The dropped player on turn: ms until the autopilot plays for them (0 = it already does). */
  absent: AbsentTurn | null;
  /** Dropped players I may press "Remover" on (gone for `REMOVE_AFTER_MS` or more). */
  removableIds: string[];
  /** I came back after the autopilot played for me; cleared by my next input. */
  autopilotNotice: boolean;
  lastResult: RoundResult | null;
  nextRoundInMs: number | null;
  winnerIds: string[];
}

/* ------------------------------------------------------------------ */
/* Events (room.emit) for sounds and animations                        */
/* ------------------------------------------------------------------ */

export type GameEvent =
  | { type: "round_start"; round: number }
  | { type: "played"; play: PlayRecord }
  | { type: "pile_taken"; playerId: string; count: number }
  | { type: "drew"; playerId: string; count: number }
  | { type: "forgot"; playerId: string }
  | { type: "turn"; playerId: string }
  | { type: "round_end"; round: number }
  | { type: "game_over"; winnerIds: string[] }
  /** Only to the phone that sent an input the rules refused, with a pt-BR reason. */
  | { type: "rejected"; playerId: string; message: string };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "round_start",
  "played",
  "pile_taken",
  "drew",
  "forgot",
  "turn",
  "round_end",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
