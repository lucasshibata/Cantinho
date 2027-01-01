import { COPIES, DEFAULT_OPTIONS } from "./constants";
import {
  CHARACTERS,
  type ActionInfo,
  type Card,
  type Character,
  type GameEvent,
  type LogEntry,
  type LossReason,
  type MatchOptions,
  type Phase,
  type RevealInfo,
  type WindowStage,
} from "./types";

/** Where the play goes after a loss or a moment on screen. */
export type Step = "block_window" | "effect" | "end";

export interface Seat {
  playerId: string;
  name: string;
  coins: number;
  /** Secret. Influences still face down. */
  hand: Card[];
  revealed: Character[];
  gone: boolean;
  /** Disconnected for longer than the grace period. */
  away: boolean;
  place: number | null;
  wins: number;
  /** Sum of the matches, for the room scoreboard. */
  points: number;
}

export interface Clock {
  /** Grows with every new clock, so the timers and the screens know it is another one. */
  seq: number;
  totalMs: number;
  /** Room time; null while paused. */
  endsAt: number | null;
  /** What was left when it paused; null while running. */
  left: number | null;
}

export interface State {
  phase: Phase;
  options: MatchOptions;
  leaderPaused: boolean;
  tvGone: boolean;
  match: number;
  seats: Seat[];
  /** Secret. Top = last element. */
  deck: Card[];
  turnId: string | null;
  turnSeq: number;
  action: ActionInfo | null;
  window: { seq: number; stage: WindowStage; passedIds: string[] } | null;
  /** Grows with every window of the room, so an old tap never matches a new one. */
  windowSeq: number;
  /** `truth` is secret until the suspense is over. */
  reveal: (RevealInfo & { truth: boolean }) | null;
  loss: { playerId: string; reason: LossReason } | null;
  /** Secret. Cards drawn by the Espiã. */
  drawn: Card[];
  /** After `lose` or `show`. */
  next: Step | null;
  clock: Clock | null;
  clockSeq: number;
  winnerId: string | null;
  log: LogEntry[];
}

export interface Ctx {
  now: number;
  random: () => number;
  leaderId: string | null;
  events: GameEvent[];
}

export function buildDeck(): Card[] {
  return CHARACTERS.flatMap((character) =>
    Array.from({ length: COPIES }, (_, i) => ({ id: `${character}-${i + 1}`, character })),
  );
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function createInitialState(players: readonly { id: string; name: string }[]): State {
  return {
    phase: "setup",
    options: { ...DEFAULT_OPTIONS },
    leaderPaused: false,
    tvGone: false,
    match: 0,
    seats: players.map((p) => ({
      playerId: p.id,
      name: p.name,
      coins: 0,
      hand: [],
      revealed: [],
      gone: false,
      away: false,
      place: null,
      wins: 0,
      points: 0,
    })),
    deck: [],
    turnId: null,
    turnSeq: 0,
    action: null,
    window: null,
    windowSeq: 0,
    reveal: null,
    loss: null,
    drawn: [],
    next: null,
    clock: null,
    clockSeq: 0,
    winnerId: null,
    log: [],
  };
}

export const isPaused = (state: State): boolean => state.leaderPaused || state.tvGone;
export const isAlive = (seat: Seat): boolean => !seat.gone && seat.hand.length > 0;
export const aliveSeats = (state: State): Seat[] => state.seats.filter(isAlive);

export function seatOf(state: State, id: string | null): Seat | undefined {
  return id === null ? undefined : state.seats.find((s) => s.playerId === id);
}

export function aliveSeat(state: State, id: string | null): Seat | undefined {
  const seat = seatOf(state, id);
  return seat && isAlive(seat) ? seat : undefined;
}

export function setClock(state: State, ctx: Ctx, ms: number | null): void {
  if (ms === null) {
    state.clock = null;
    return;
  }
  const paused = isPaused(state);
  state.clock = {
    seq: ++state.clockSeq,
    totalMs: ms,
    endsAt: paused ? null : ctx.now + ms,
    left: paused ? ms : null,
  };
}

export function clockRemaining(clock: Clock, now: number): number {
  return clock.left ?? Math.max(0, (clock.endsAt ?? now) - now);
}
