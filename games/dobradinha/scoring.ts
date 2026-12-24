import { FORGOTTEN_PENALTY } from "./constants";
import { tieValue } from "./deck";
import type { Card, RoundScoreLine, State } from "./types";

export function activeSeatIds(state: Pick<State, "seatIds" | "removedIds">): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
}

export function sumValues(cards: readonly Card[]): number {
  return cards.reduce((sum, c) => sum + (c.kind === "number" ? c.value : 0), 0);
}

/**
 * Round scoring: the FEWEST cards in the score pile is position 1 (the winner of the round, listed
 * first). Points go the other way: most cards = 1 point ... fewest = N. Ties share the position and
 * the points, and the next ones are skipped (points 1, 2, 2, 4 from the biggest pile). Holding the Forgotten card at the end costs `FORGOTTEN_PENALTY`.
 */
export function scoreRound(
  state: Pick<State, "seatIds" | "removedIds" | "scorePiles" | "forgottenId">,
): RoundScoreLine[] {
  const ids = activeSeatIds(state);
  const counts = new Map(ids.map((id) => [id, state.scorePiles[id]?.length ?? 0]));
  const lines = ids.map((playerId): RoundScoreLine => {
    const count = counts.get(playerId) ?? 0;
    const position = 1 + ids.filter((id) => (counts.get(id) ?? 0) < count).length;
    const positionPoints = 1 + ids.filter((id) => (counts.get(id) ?? 0) > count).length;
    const tied = ids.some((id) => id !== playerId && counts.get(id) === count);
    const forgottenPenalty = state.forgottenId === playerId ? -FORGOTTEN_PENALTY : 0;
    return {
      playerId,
      pileCount: count,
      pileValueSum: sumValues(state.scorePiles[playerId] ?? []),
      position,
      tied,
      positionPoints,
      forgottenPenalty,
      total: positionPoints + forgottenPenalty,
    };
  });
  return lines.sort((a, b) => a.position - b.position);
}

/**
 * Winners of the match among seats still in it: most points; tie-break fewer cards in the last
 * round's score pile, then lower sum of their values; still tied = shared win.
 */
export function matchWinners(
  state: Pick<State, "seatIds" | "removedIds" | "points" | "results">,
): string[] {
  const ids = activeSeatIds(state);
  if (ids.length === 0) return [];
  const best = Math.max(...ids.map((id) => state.points[id] ?? 0));
  let pool = ids.filter((id) => (state.points[id] ?? 0) === best);
  const last = state.results[state.results.length - 1];
  const lineOf = (id: string) => last?.lines.find((l) => l.playerId === id);
  const narrow = (metric: (id: string) => number): void => {
    if (pool.length < 2) return;
    const min = Math.min(...pool.map(metric));
    pool = pool.filter((id) => metric(id) === min);
  };
  narrow((id) => lineOf(id)?.pileCount ?? 0);
  narrow((id) => lineOf(id)?.pileValueSum ?? 0);
  return pool;
}

/** Hand as a descending list of values (specials and wilds count 0) for the starter tie-break. */
export function handKey(hand: readonly Card[]): number[] {
  return hand.map(tieValue).sort((a, b) => b - a);
}

/** > 0 when `a` beats `b` (lexicographic, higher first). */
export function compareHandKeys(a: readonly number[], b: readonly number[]): number {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const diff = (a[i] ?? -1) - (b[i] ?? -1);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Who opens the next round: lowest total points; tie -> best initial hand (compared by value
 * descending); still tied -> random.
 */
export function chooseStarter(
  state: Pick<State, "seatIds" | "removedIds" | "points" | "hands">,
  random: () => number,
): string {
  const ids = activeSeatIds(state);
  const low = Math.min(...ids.map((id) => state.points[id] ?? 0));
  let pool = ids.filter((id) => (state.points[id] ?? 0) === low);
  if (pool.length > 1) {
    const keys = new Map(pool.map((id) => [id, handKey(state.hands[id] ?? [])]));
    let best = pool[0] as string;
    for (const id of pool) {
      if (compareHandKeys(keys.get(id) as number[], keys.get(best) as number[]) > 0) best = id;
    }
    pool = pool.filter(
      (id) => compareHandKeys(keys.get(id) as number[], keys.get(best) as number[]) === 0,
    );
  }
  return pool[Math.floor(random() * pool.length)] as string;
}
