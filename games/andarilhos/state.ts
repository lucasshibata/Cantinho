import { ENCOUNTERS, SOUVENIRS, TRAVELERS, TRAVELERS_OFFERED, VIEWS, type AwardId, type ViewKind } from "./config";
import type { AwardWinner, Decision, GameEvent, Outcome, Phase } from "./types";

/** Server state of Andarilhos: JSON-plain, changed only by `rules.ts` and `stops.ts`. */

export interface Seat {
  playerId: string;
  /** Travelers offered in `pick` (secret). */
  offers: string[];
  travelerId: string | null;
  position: number;
  slot: number;
  coins: number;
  points: number;
  itemIds: string[];
  parts: Record<ViewKind, number>;
  dishIds: string[];
  mealSpent: number;
  springs: number;
  encounters: number;
  offered: number;
  awards: number;
  removed: boolean;
}

export interface AwardResult {
  winners: AwardWinner[];
  values: { playerId: string; value: number }[] | null;
}

export interface State {
  phase: Phase;
  stepSeq: number;
  stepStartedAt: number;
  /** When the current step ends by itself; null while it waits for a player. */
  endsAt: number | null;
  seats: Seat[];
  /** Players at the start: sizes the menus and turns the second places on. */
  startCount: number;
  turnId: string | null;
  walk: { playerId: string; from: number; to: number; ms: number } | null;
  decision: Decision | null;
  /** The stop being resolved; public only in `show`. */
  outcome: Outcome | null;
  outcomeSeq: number;
  souvenirDeck: string[];
  souvenirDiscard: string[];
  encounterDeck: string[];
  encounterDiscard: string[];
  /** Dishes left at each inn already reached, by position. */
  menus: Record<number, string[]>;
  usedDishIds: string[];
  firstToFinish: Record<ViewKind, string | null>;
  awardIndex: number;
  /** Null during the suspense. */
  awardResult: (AwardResult & { id: AwardId }) | null;
  /** Events not yet sent; drained by the server. */
  events: GameEvent[];
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

const perView = <T>(value: T): Record<ViewKind, T> =>
  Object.fromEntries(VIEWS.map((view) => [view, value])) as Record<ViewKind, T>;

function newSeat(playerId: string, offers: string[]): Seat {
  return {
    playerId,
    offers,
    travelerId: null,
    position: 0,
    slot: 0,
    coins: 0,
    points: 0,
    itemIds: [],
    parts: perView(0),
    dishIds: [],
    mealSpent: 0,
    springs: 0,
    encounters: 0,
    offered: 0,
    awards: 0,
    removed: false,
  };
}

export function createState(playerIds: readonly string[], random: () => number): State {
  const travelers = shuffle(TRAVELERS, random).map((t) => t.id);
  return {
    phase: "pick",
    stepSeq: 0,
    stepStartedAt: 0,
    endsAt: null,
    seats: playerIds.map((id, i) => newSeat(id, travelers.slice(i * TRAVELERS_OFFERED, (i + 1) * TRAVELERS_OFFERED))),
    startCount: playerIds.length,
    turnId: null,
    walk: null,
    decision: null,
    outcome: null,
    outcomeSeq: 0,
    souvenirDeck: shuffle(SOUVENIRS.map((s) => s.id), random),
    souvenirDiscard: [],
    encounterDeck: shuffle(
      ENCOUNTERS.flatMap((e) => Array.from({ length: e.copies }, () => e.id)),
      random,
    ),
    encounterDiscard: [],
    menus: {},
    usedDishIds: [],
    firstToFinish: perView<string | null>(null),
    awardIndex: 0,
    awardResult: null,
    events: [],
  };
}
