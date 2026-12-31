/**
 * Shared contract of Poker (no-limit Texas Hold'em, virtual chips only). Safe to import from
 * host and controller: the engine produces these shapes and the UI only reads them.
 * The engine's own state lives in `state.ts` and never reaches a client.
 */

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"] as const;
export type Rank = (typeof RANKS)[number];
/** Spades, hearts, diamonds, clubs. */
export const SUITS = ["s", "h", "d", "c"] as const;
export type Suit = (typeof SUITS)[number];
/** "As" = ace of spades, "Td" = ten of diamonds. */
export type Card = `${Rank}${Suit}`;

export type Mode = "cash" | "tournament";

export interface MatchConfig {
  mode: Mode;
  startingStack: number;
  /** The big blind is the double. In a tournament, the first level. */
  smallBlind: number;
  turnSeconds: number;
  /** Tournament only. */
  levelMinutes: number;
  /** Tournament only. */
  ante: boolean;
}

export interface Blinds {
  small: number;
  big: number;
  ante: number;
}

/**
 * - `setup`: the leader chooses on the phone.
 * - `hand`: betting, or a pause between streets (`turnId` null).
 * - `result`: showdown or everybody folded; the next hand starts by itself.
 * - `waiting`: cash with fewer than 2 players able to play (rebuys, late players).
 * - `final`: the match is over.
 */
export type Phase = "setup" | "hand" | "result" | "waiting" | "final";
export type Street = "preflop" | "flop" | "turn" | "river";
export type PauseReason = "leader" | "tv";
export type PreAction = "fold" | "check_fold" | "call_any";

export type Action =
  | { type: "fold" }
  | { type: "check" }
  | { type: "call" }
  /** Bet or raise: `to` is the total of the player's bet in this street, not the increment. */
  | { type: "raise"; to: number }
  | { type: "all_in" };

export type Input =
  /** Leader, `setup`. Only what changed. */
  | { type: "set_config"; config: Partial<MatchConfig> }
  | { type: "start" }
  /** Player on turn. `seq` = the `turnSeq` seen on the phone, so a double tap never acts twice. */
  | { type: "act"; seq: number; action: Action }
  /** Out of turn; null clears it. Private: nobody else sees it. */
  | { type: "pre"; pre: PreAction | null }
  /** `result`: shows my cards to the table. */
  | { type: "show" }
  /** Cash: back to the starting stack from the next hand on. */
  | { type: "rebuy" }
  /** Cash: out from the next hand on. */
  | { type: "sit_out" }
  /** Not away anymore. */
  | { type: "sit_in" }
  /* Leader. */
  | { type: "pause" }
  | { type: "resume" }
  /** Ends the match after the current hand (toggle: sent again, it gives up ending). */
  | { type: "end" }
  | { type: "remove"; playerId: string };

/** What a seat did last in this street (label over the seat). `amount` = chips put in now. */
export interface LastAction {
  type: "fold" | "check" | "call" | "bet" | "raise" | "all_in" | "small_blind" | "big_blind" | "post";
  amount: number;
}

export type SeatStatus =
  /** Has cards and may still act. */
  | "active"
  | "folded"
  | "all_in"
  /** Not in this hand: enters in the next one. */
  | "waiting"
  /** Cash: not being dealt in. */
  | "sitting_out"
  /** No chips. Cash: may rebuy. Tournament: eliminated in this hand. */
  | "busted";

export interface SeatView {
  /** Fixed place at the table, 0 to 8, clockwise. There may be holes. */
  seat: number;
  playerId: string;
  /** Chips behind (without `bet`). */
  stack: number;
  /** Chips in front of the player in this street. */
  bet: number;
  status: SeatStatus;
  /** Does not answer (dropped or lost the clock): the table plays check or fold. */
  away: boolean;
  /** Holds two face-down cards (or `cards`). */
  hasCards: boolean;
  /** Only when they are public: showdown, all-in with no more bets, or shown by choice. */
  cards: Card[] | null;
  lastAction: LastAction | null;
}

export interface PotView {
  amount: number;
  /** Who can win it. */
  playerIds: string[];
}

export interface HandReveal {
  playerId: string;
  cards: Card[];
  /** E.g. "Full house, damas com setes". Null when shown before the river was dealt. */
  handName: string | null;
  /** The 5 cards of the best hand; empty when `handName` is null. */
  best: Card[];
}

export interface PotAward {
  /** 0 = main pot. */
  pot: number;
  amount: number;
  winners: { playerId: string; amount: number }[];
}

export interface HandResult {
  /** Everybody else folded. */
  uncontested: boolean;
  awards: PotAward[];
  /** In the order the cards are shown. Grows if somebody shows by choice. */
  reveals: HandReveal[];
  /** Reached the showdown, lost and did not have to show. */
  muckedIds: string[];
  /** Tournament: who went out in this hand. */
  eliminated: { playerId: string; place: number }[];
}

export interface StandingLine {
  playerId: string;
  /** 1-based; ties repeat it. */
  place: number;
  /** Chips at the end. */
  chips: number;
  /** Cash: chips at the end minus everything bought. Null in a tournament. */
  net: number | null;
}

/** Public events: never carry a hidden card. */
export type GameEvent =
  | { type: "hand_start"; handNo: number }
  | { type: "blinds"; smallId: string | null; bigId: string }
  | { type: "action"; playerId: string; action: LastAction["type"]; amount: number; to: number; timeout: boolean }
  /** Uncovered part of a bet going back to its owner. */
  | { type: "refund"; playerId: string; amount: number }
  | { type: "street"; street: Street; cards: Card[] }
  /** No more bets are possible: hands open, the rest of the board comes slowly. */
  | { type: "runout" }
  | { type: "showdown" }
  | { type: "won"; playerIds: string[]; amount: number; handName: string | null }
  | { type: "shown"; playerId: string }
  | { type: "level_up"; level: number; blinds: Blinds }
  | { type: "eliminated"; playerId: string; place: number }
  | { type: "joined"; playerId: string }
  | { type: "left"; playerId: string }
  | { type: "rebuy"; playerId: string; amount: number }
  | { type: "paused"; reason: PauseReason }
  | { type: "resumed" }
  | { type: "game_over"; winnerIds: string[] }
  /** Only for the phone that sent a refused input. Not in the log. */
  | { type: "rejected"; playerId: string; message: string };

export interface LogEntry {
  seq: number;
  event: GameEvent;
}

/** What everybody may see. The TV gets exactly this. All times are durations. */
export interface HostView {
  phase: Phase;
  config: MatchConfig;
  /** 0 during `setup`. */
  handNo: number;
  /** Who is at the table. In `setup`, everybody with the starting stack. */
  seats: SeatView[];
  /** The button may be on an empty seat (dead button). Null before the first hand. */
  buttonSeat: number | null;
  /** Null when the small blind is dead. */
  smallBlindSeat: number | null;
  bigBlindSeat: number | null;
  street: Street;
  board: Card[];
  /** Already collected (without the bets in front of the players). First = main pot. */
  pots: PotView[];
  /** Everything at stake: `pots` + bets in front of the players. */
  potTotal: number;
  blinds: Blinds;
  /** Tournament only. `remainingMs` freezes while paused; the new level starts with a new hand. */
  level: { number: number; remainingMs: number; next: Blinds } | null;
  turnId: string | null;
  /** Grows at every turn. */
  turnSeq: number;
  /** Null without a turn. Frozen while paused. */
  turnRemainingMs: number | null;
  turnTotalMs: number;
  /** Hands are open and no more bets are possible. */
  runout: boolean;
  /** Only in `result`. */
  result: HandResult | null;
  /** `result`: until the next hand. */
  nextHandInMs: number | null;
  paused: PauseReason | null;
  /** The match ends after this hand. */
  ending: boolean;
  /** Only in `final`. */
  standings: StandingLine[] | null;
  log: LogEntry[];
}

/** What the player on turn may do. Every value was computed by the server. */
export interface ActionOptions {
  canCheck: boolean;
  /** Chips to put in; 0 when there is nothing to call. Never above the stack. */
  callAmount: number;
  /** Calling takes the whole stack. */
  callIsAllIn: boolean;
  /**
   * Null when raising is not allowed (no right to, not enough chips for more than a call, or
   * nobody left to answer). Values are totals of the street (`Action.raise.to`).
   */
  raise: {
    /** "bet" when nobody bet in this street yet. */
    kind: "bet" | "raise";
    /** Smallest valid value; equals `max` when only the all-in is possible. */
    min: number;
    /** All-in. */
    max: number;
    /** Suggestions, already between `min` and `max`. */
    halfPot: number;
    pot: number;
  } | null;
}

export interface PlayerView extends HostView {
  /** Chooses the rules, pauses, ends and removes. */
  isLeader: boolean;
  /** Null for who only watches (late in a tournament, eliminated, removed). */
  me: {
    seat: number;
    status: SeatStatus;
    away: boolean;
    stack: number;
    bet: number;
    /** My two cards, or empty when I am not in the hand. */
    cards: Card[];
    /** Best hand so far, e.g. "Par de valetes"; null without cards. */
    handName: string | null;
    /** Chips I would have to put in to stay (also out of turn). */
    toCall: number;
    /** Only on my turn, not paused. */
    options: ActionOptions | null;
    pre: PreAction | null;
    /** I may leave a pre-action now. */
    canPre: boolean;
    /** `result`: my cards are still hidden and I may show them. */
    canShow: boolean;
    /** Cash: stack below the starting one, and none asked for yet. */
    canRebuy: boolean;
    /** Asked for: comes with the next hand. */
    rebuyPending: boolean;
    /** Cash: will be out from the next hand on. */
    sitOutNext: boolean;
  } | null;
  /** Tournament: my place, once eliminated. */
  myPlace: number | null;
  /** The leader took me out of the match. */
  removed: boolean;
}

const EVENT_TYPES: ReadonlySet<string> = new Set<GameEvent["type"]>([
  "hand_start",
  "blinds",
  "action",
  "refund",
  "street",
  "runout",
  "showdown",
  "won",
  "shown",
  "level_up",
  "eliminated",
  "joined",
  "left",
  "rebuy",
  "paused",
  "resumed",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
