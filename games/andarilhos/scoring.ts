import { ACHIEVEMENT_POINTS, FIRST_VIEW_POINTS, TEMPLE_RANK_POINTS, VIEWS, type AwardId, type ViewKind } from "./config";
import { activeSeats } from "./queries";
import type { AwardResult, Seat, State } from "./state";

/* Final awards, ranking and the scores handed to the room. Pure. */

const ACHIEVEMENTS: Readonly<Record<"meals" | "springs" | "encounters" | "souvenirs", (seat: Seat) => number>> = {
  meals: (s) => s.mealSpent,
  springs: (s) => s.springs,
  encounters: (s) => s.encounters,
  souvenirs: (s) => s.itemIds.length,
};

const isView = (id: AwardId): id is ViewKind => (VIEWS as readonly string[]).includes(id);

/** Standard competition ranking over who offered something. */
function templeWinners(seats: readonly Seat[]): AwardResult["winners"] {
  const givers = seats.filter((s) => s.offered > 0).sort((a, b) => b.offered - a.offered);
  const last = TEMPLE_RANK_POINTS[TEMPLE_RANK_POINTS.length - 1] ?? 0;
  return givers.map((seat) => {
    const place = givers.findIndex((o) => o.offered === seat.offered);
    return { playerId: seat.playerId, points: TEMPLE_RANK_POINTS[place] ?? last };
  });
}

export function awardResult(state: State, id: AwardId): AwardResult {
  const seats = activeSeats(state);
  if (isView(id)) {
    const first = seats.find((s) => s.playerId === state.firstToFinish[id]);
    return { winners: first ? [{ playerId: first.playerId, points: FIRST_VIEW_POINTS }] : [], values: null };
  }
  const value = id === "temple" ? (s: Seat) => s.offered : ACHIEVEMENTS[id];
  const values = seats.map((s) => ({ playerId: s.playerId, value: value(s) }));
  if (id === "temple") return { winners: templeWinners(seats), values };
  const max = Math.max(0, ...values.map((v) => v.value));
  const winners = values
    .filter((v) => max > 0 && v.value === max)
    .map((v) => ({ playerId: v.playerId, points: ACHIEVEMENT_POINTS }));
  return { winners, values };
}

const compare = (a: Seat, b: Seat) => b.points - a.points || b.awards - a.awards;

/** Place of each player still in the match: points, then awards; still tied, same place. */
export function places(state: State): Map<string, number> {
  const seats = activeSeats(state);
  return new Map(seats.map((s) => [s.playerId, 1 + seats.filter((o) => compare(o, s) < 0).length]));
}

/** The room only uses the order: always above 0, the awards as a fraction for the tiebreak. */
export function roomScores(state: State): Record<string, number> {
  return Object.fromEntries(activeSeats(state).map((s) => [s.playerId, 1 + s.points + s.awards * 0.01]));
}
