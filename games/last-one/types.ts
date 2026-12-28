/**
 * Shared contract of Last One (shedding card game). Safe to import from host and controller:
 * the engine (rules.ts/server.ts) produces these shapes and the UI only reads them.
 */

export const COLORS = ["coral", "amber", "teal", "violet"] as const;
export type Color = (typeof COLORS)[number];

export type CardKind = "number" | "skip" | "reverse" | "draw2" | "wild" | "wild4";

export interface Card {
  /** Unique in the deck, e.g. `coral-7-1`, `teal-skip-0`, `wild4-2`. */
  id: string;
  kind: CardKind;
  /** Null for wild cards (the chosen color is `State.activeColor`, never on the card). */
  color: Color | null;
  /** 0..9 for numbers, null for the rest. */
  value: number | null;
}

export type Mode = "quick" | "points";

export interface MatchOptions {
  mode: Mode;
  /** Points that end a "points" match: one of `TARGETS`. */
  target: number;
  /** "Acumular compras": answer +2 with +2 and +4 with +4. */
  stack: boolean;
  /** "Comprar até conseguir jogar". */
  drawUntil: boolean;
  /** "Corrida do 9": after a 9 everybody taps the pile; the last one draws. */
  nines: boolean;
  /** "Corte": a card identical to the top may be played out of turn. */
  cut: boolean;
  /** "Bloquear +2 e +4": a Skip of any color cancels the draw. */
  block: boolean;
  /** "Troca de mãos no 0": every hand goes to the next player. */
  swapZero: boolean;
  /** "Descarte em massa": number cards that may go down together. */
  mass: MassMode;
}

export const MASS_MODES = ["off", "number", "color"] as const;
export type MassMode = (typeof MASS_MODES)[number];

export type Phase = "setup" | "playing" | "round_end" | "final";

/** Draw waiting for an answer (only with `stack` or `block`). */
export interface Pending {
  kind: "draw2" | "wild4";
  count: number;
}

/** Everybody tapping the pile after a 9. The turn waits. */
export interface Race {
  /** Room time. */
  endsAt: number;
  /** In the order they tapped. */
  tappedIds: string[];
}

export interface ResultLine {
  playerId: string;
  /** Revealed hand. */
  hand: Card[];
  handPoints: number;
  /** Points won in this round (0 for who did not win it). */
  gained: number;
  /** Match points after the round. */
  total: number;
}

export interface RoundResult {
  round: number;
  /** Ended because nobody could draw or wanted to play. */
  locked: boolean;
  winnerIds: string[];
  lines: ResultLine[];
}

export interface State {
  phase: Phase;
  options: MatchOptions;
  /** 1-based; 0 during setup. */
  round: number;
  /** Seat order (clockwise), bots included. */
  seatIds: string[];
  /** Out of the match for good (left, or lost 3 turns in a row to the clock). */
  removedIds: string[];
  /** Secret. */
  hands: Record<string, Card[]>;
  /** Secret. Top = last element. */
  drawPile: Card[];
  /** Top = last element. */
  discard: Card[];
  activeColor: Color;
  /** 1 = clockwise. */
  direction: 1 | -1;
  turnId: string;
  /** Grows at every turn, so a repeated turn of the same player is a new one. */
  turnSeq: number;
  /** Room time. */
  turnEndsAt: number;
  /** Playable card drawn in this turn: the only one that may be played now. */
  drawnId: string | null;
  pending: Pending | null;
  /** While it is open nobody plays; `turnId` is still who played the 9. */
  race: Race | null;
  /** Players who passed in a row with no card left to draw. */
  passedIds: string[];
  /** Turns in a row lost to the clock. */
  missed: Record<string, number>;
  /** Players with a valid "Last!". */
  calledIds: string[];
  /** Room time when the "Last!" window of a player closes (only who has not called). */
  windows: Record<string, number>;
  points: Record<string, number>;
  result: RoundResult | null;
  /** Only in `final`. */
  winnerIds: string[];
  log: LogEntry[];
}

export type Input =
  /** VIP, `setup`. Only what changed, so two quick taps never undo each other. */
  | { type: "set_options"; options: Partial<MatchOptions> }
  | { type: "start" }
  /**
   * Player on turn, or anybody with an identical card when `cut` is on. `color` is required for
   * wild cards, unless it is the last card. `extraIds` (only with `mass`) go down with the first
   * card, in this order: the last one stays on top.
   */
  | { type: "play"; cardId: string; color?: Color; extraIds?: string[] }
  /** Race of the 9: tapped the pile. */
  | { type: "tap" }
  /** Player on turn: draws (or takes the whole accumulated draw). */
  | { type: "draw" }
  /** Player on turn: after drawing, or when there is no card to draw. */
  | { type: "pass" }
  /** "Last!" */
  | { type: "call" }
  /** "Esqueceu!": catches every opponent with an open window. A wrong one does nothing. */
  | { type: "denounce" }
  /** VIP, `round_end`. */
  | { type: "next_round" };

export type DrawReason = "choice" | "effect" | "forgot" | "timeout" | "nine";

/** Public events: never carry a hidden card, only counts. */
export type GameEvent =
  | { type: "round_start"; round: number }
  | { type: "played"; playerId: string; card: Card; color: Color; count: number; cut: boolean }
  /** A Skip canceled a draw of `count` cards. */
  | { type: "blocked"; playerId: string; count: number }
  /** A 0 made every hand go to the next player. */
  | { type: "swapped" }
  /** A 9 opened the race. */
  | { type: "race" }
  | { type: "skipped"; playerId: string }
  | { type: "drew"; playerId: string; count: number; reason: DrawReason }
  | { type: "passed"; playerId: string; timeout: boolean }
  | { type: "called"; playerId: string }
  | { type: "denounced"; playerId: string; byId: string }
  | { type: "removed"; playerId: string }
  | { type: "round_end"; winnerIds: string[]; locked: boolean }
  | { type: "game_over"; winnerIds: string[] }
  /** Only for the phone that sent a refused input. */
  | { type: "rejected"; playerId: string; message: string };

export interface LogEntry {
  seq: number;
  event: GameEvent;
}

export interface SeatInfo {
  playerId: string;
  cardCount: number;
  points: number;
  /** Has a valid "Last!". */
  called: boolean;
  isTurn: boolean;
  removed: boolean;
}

/** What everybody may see. The TV gets exactly this. */
export interface HostView {
  phase: Phase;
  options: MatchOptions;
  round: number;
  seats: SeatInfo[];
  top: Card | null;
  activeColor: Color;
  direction: 1 | -1;
  drawCount: number;
  pending: Pending | null;
  race: { tappedIds: string[]; remainingMs: number } | null;
  /** Null during the race of the 9. */
  turnId: string | null;
  turnSeq: number;
  /** Duration, not a timestamp. Null outside `playing`. */
  turnRemainingMs: number | null;
  /** All hands revealed: `round_end` and `final`. */
  result: RoundResult | null;
  nextRoundInMs: number | null;
  winnerIds: string[];
  log: LogEntry[];
}

export interface PlayerView extends HostView {
  spectator: boolean;
  /** Was in the match and got removed. */
  removed: boolean;
  canConfigure: boolean;
  hand: Card[];
  myTurn: boolean;
  /** Cards that may be played right now (out of my turn, only the ones that cut). */
  playableIds: string[];
  drawnId: string | null;
  canDraw: boolean;
  canPass: boolean;
  canCall: boolean;
  /** Has a valid "Last!". */
  called: boolean;
  canDenounce: boolean;
  /** Race of the 9: I still have to tap. */
  canTap: boolean;
  /** I may add more cards to the one I play now. */
  canMass: boolean;
}

const EVENT_TYPES: ReadonlySet<string> = new Set<GameEvent["type"]>([
  "round_start",
  "played",
  "blocked",
  "swapped",
  "race",
  "skipped",
  "drew",
  "passed",
  "called",
  "denounced",
  "removed",
  "round_end",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
