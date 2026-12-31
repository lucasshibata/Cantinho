import { MAX_SEATS } from "./constants";
import type {
  Card,
  GameEvent,
  HandResult,
  LastAction,
  LogEntry,
  MatchConfig,
  Phase,
  PreAction,
  StandingLine,
  Street,
} from "./types";

/** A chair at the table. It exists while the player takes part in the match. */
export interface Seat {
  seat: number;
  playerId: string;
  /** Chips behind. */
  stack: number;
  /** Put in during this street (part of `total`). */
  bet: number;
  /** Put in during this hand (ante and bets; dead money is apart). */
  total: number;
  /** Hole cards of the current (or last) hand; empty when not dealt in. */
  cards: Card[];
  folded: boolean;
  /** Acted in this street, and the current bet right after that. */
  acted: boolean;
  actedBet: number;
  lastAction: LastAction | null;
  away: boolean;
  /** Turns in a row lost to the clock. */
  misses: number;
  sittingOut: boolean;
  sitOutNext: boolean;
  rebuyPending: boolean;
  owesBig: boolean;
  owesSmall: boolean;
  pre: PreAction | null;
  /** Cards are public. */
  shown: boolean;
  /** Stack when the current hand began (tournament placing). */
  startStack: number;
}

/** What survives the seat: needed for standings and room scores. */
export interface PlayerRecord {
  id: string;
  /** Chips bought in (starting stack plus rebuys). */
  bought: number;
  handsDealt: number;
  left: boolean;
  /** Tournament: final place once out. */
  place: number | null;
}

export type ClockKind = "deal" | "turn" | "street" | "result" | "final";

/** The single main clock of the match. Frozen (`left` set) while paused. */
export interface Clock {
  kind: ClockKind;
  /** Changes every time the deadline changes. */
  seq: number;
  totalMs: number;
  endsAt: number;
  left: number | null;
}

export interface State {
  phase: Phase;
  config: MatchConfig;
  /** Sorted by seat number. */
  seats: Seat[];
  records: Record<string, PlayerRecord>;
  /** Taken out by the leader: they only watch and cannot come back. */
  removedIds: string[];
  handNo: number;
  buttonSeat: number | null;
  /** Position of the small blind, even when nobody sits there (`smallDead`). */
  smallBlindSeat: number | null;
  smallDead: boolean;
  bigBlindSeat: number | null;
  street: Street;
  board: Card[];
  /** SECRET: the rest of the deck. */
  deck: Card[];
  currentBet: number;
  lastFullRaise: number;
  /** Last who bet or raised in this street. */
  aggressorId: string | null;
  /** Owed small blinds paid as dead money. */
  dead: number;
  /** Chips left in the hand by players who are gone. */
  ghosts: { total: number; bet: number }[];
  turnId: string | null;
  turnSeq: number;
  runout: boolean;
  result: HandResult | null;
  leaderPaused: boolean;
  tvDown: boolean;
  ending: boolean;
  standings: StandingLine[] | null;
  clock: Clock | null;
  clockSeq: number;
  /** Tournament level in play (1-based). */
  level: number;
  /** Tournament clock: time played so far, plus since when it runs (null when stopped). */
  playedMs: number;
  playedSince: number | null;
  totalBought: number;
  chipsOut: number;
  log: LogEntry[];
}

export interface PlayerInfo {
  id: string;
  connected: boolean;
  isBot: boolean;
  isVip: boolean;
}

/** Everything the engine may read from outside. `events` collects what happened. */
export interface Ctx {
  now: number;
  random: () => number;
  players: readonly PlayerInfo[];
  events: GameEvent[];
}

export const seatOf = (state: State, playerId: string): Seat | undefined =>
  state.seats.find((s) => s.playerId === playerId);

export const isDealt = (seat: Seat): boolean => seat.cards.length === 2;
export const isLive = (seat: Seat): boolean => isDealt(seat) && !seat.folded;
export const canAct = (seat: Seat): boolean => isLive(seat) && seat.stack > 0;
export const liveSeats = (state: State): Seat[] => state.seats.filter(isLive);

export function lowestFreeSeat(state: State): number | null {
  for (let i = 0; i < MAX_SEATS; i++) if (!state.seats.some((s) => s.seat === i)) return i;
  return null;
}

export function createSeat(seat: number, playerId: string, stack: number): Seat {
  return {
    seat,
    playerId,
    stack,
    bet: 0,
    total: 0,
    cards: [],
    folded: false,
    acted: false,
    actedBet: 0,
    lastAction: null,
    away: false,
    misses: 0,
    sittingOut: false,
    sitOutNext: false,
    rebuyPending: false,
    owesBig: false,
    owesSmall: false,
    pre: null,
    shown: false,
    startStack: stack,
  };
}

export const createRecord = (id: string, bought: number): PlayerRecord => ({
  id,
  bought,
  handsDealt: 0,
  left: false,
  place: null,
});

/** Chips currently at stake in the hand. */
export function chipsInHand(state: State): number {
  const seats = state.seats.reduce((sum, s) => sum + s.total, 0);
  return seats + state.dead + state.ghosts.reduce((sum, g) => sum + g.total, 0);
}

/* ------------------------------------ Clocks and pause ------------------------------------ */

/** A pause only exists while a match is being played. */
export function isPaused(state: State): boolean {
  const playing = state.phase === "hand" || state.phase === "result" || state.phase === "waiting";
  return playing && (state.leaderPaused || state.tvDown);
}

export function setClock(state: State, ctx: Ctx, kind: ClockKind, ms: number): void {
  const left = isPaused(state) ? ms : null;
  state.clock = { kind, seq: ++state.clockSeq, totalMs: ms, endsAt: ctx.now + ms, left };
}

export function clockRemaining(state: State, now: number): number {
  const clock = state.clock;
  if (!clock) return 0;
  return Math.max(0, clock.left ?? clock.endsAt - now);
}

export function playedTime(state: State, now: number): number {
  return state.playedMs + (state.playedSince === null ? 0 : now - state.playedSince);
}

/** Freezes or releases every clock to match the pause reasons. */
export function syncFreeze(state: State, now: number): void {
  const paused = isPaused(state);
  const clock = state.clock;
  if (paused && clock && clock.left === null) clock.left = Math.max(0, clock.endsAt - now);
  if (!paused && clock && clock.left !== null) {
    clock.endsAt = now + clock.left;
    clock.left = null;
    clock.seq = ++state.clockSeq;
  }
  if (paused && state.playedSince !== null) {
    state.playedMs += now - state.playedSince;
    state.playedSince = null;
  } else if (!paused && state.playedSince === null && state.handNo > 0 && state.phase !== "final") {
    state.playedSince = now;
  }
}
