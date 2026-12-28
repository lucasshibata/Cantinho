import type { Position } from "./board";

/** Shared contract of Rota Estelar. Safe to import from host and controller. */

export interface MatchOptions {
  /** "Partida rápida": 2 ships each, one already on the launch pad. */
  quick: boolean;
  /** "Campo de força": 2+ ships of a color on a plain square block the opponents. */
  field: boolean;
  /** "Classificação completa": the others keep playing until one is left. */
  fullRanking: boolean;
}
export const OPTION_KEYS = ["quick", "field", "fullRanking"] as const satisfies readonly (keyof MatchOptions)[];

/**
 * setup -> roll -> reveal (the die lands) -> choose (only with a real choice) -> show (the ship
 * walks, or the reason why nothing moved) -> roll again or the next player... -> final
 */
export type Phase = "setup" | "roll" | "reveal" | "choose" | "show" | "final";

export interface Seat {
  playerId: string;
  position: Position;
  /** Progress of each ship (see `board.ts`). */
  ships: number[];
  /** Out for good: left the room or lost too many turns to the clock. */
  removed: boolean;
  /** Turns in a row with something done by the clock. */
  missed: number;
  /** Rolls in a row without a 6 while no ship was in play. Never sent to the screens. */
  dry: number;
}

export interface Captured {
  playerId: string;
  ship: number;
  from: number;
}

/** A legal move of the player on turn. Equivalent ships (same place) are only one option. */
export interface MoveOption {
  ship: number;
  from: number;
  to: number;
  captured: Captured[];
}

/** What a roll led to. */
export interface Outcome {
  /** Grows with every outcome: the screens animate each one once. */
  seq: number;
  playerId: string;
  die: number;
  kind: "move" | "stuck" | "third_six";
  /** Only for `move`. */
  move: MoveOption | null;
  /** The player rolls again. */
  extra: boolean;
  /** This move took the player's last ship to the Portal. */
  finished: boolean;
}

export interface State {
  phase: Phase;
  options: MatchOptions;
  /** Clockwise. */
  seats: Seat[];
  /** Who took every ship to the Portal, in order. */
  finishedIds: string[];
  turnId: string;
  /** Grows at every phase change: one timer (and one bot plan) per step. */
  stepSeq: number;
  /** Room time when the clock acts by itself; 0 in `setup`. */
  endsAt: number;
  /** Last rolled number and how many rolls there were. */
  die: number | null;
  rollSeq: number;
  /** Sixes in a row in this turn. */
  sixes: number;
  /** The clock did something in this turn. */
  timedOut: boolean;
  outcome: Outcome | null;
}

export type Input =
  /** VIP, `setup`. Only what changed. */
  | { type: "set_options"; options: Partial<MatchOptions> }
  | { type: "start" }
  | { type: "roll" }
  | { type: "move"; ship: number };

/** Only for the phone that sent a refused input. */
export interface RejectedEvent {
  type: "rejected";
  playerId: string;
  message: string;
}

export function isRejected(value: unknown): value is RejectedEvent {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "rejected";
}

export interface SeatInfo {
  playerId: string;
  position: Position;
  ships: number[];
  removed: boolean;
  /** 1st, 2nd... only for who already finished, or for everybody in `final`. Null = no place. */
  place: number | null;
}

/** Everything is public in this game. */
export interface HostView {
  phase: Phase;
  options: MatchOptions;
  seats: SeatInfo[];
  /** Null in `setup` and `final`. */
  turnId: string | null;
  stepSeq: number;
  /** Duration; only in `roll` and `choose`. */
  remainingMs: number | null;
  die: number | null;
  rollSeq: number;
  /** Only in `choose`. */
  moves: MoveOption[];
  outcome: Outcome | null;
}

export interface PlayerView extends HostView {
  spectator: boolean;
  /** Was in the match and got removed. */
  removed: boolean;
  canConfigure: boolean;
  canRoll: boolean;
  canMove: boolean;
}
