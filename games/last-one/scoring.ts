import { handPoints } from "./deck";
import type { ResultLine, RoundResult, State } from "./types";

export function activeIds(state: State): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
}

/** Who has the lightest hand (several when tied): winners of a locked round. */
export function lightestHands(state: State): string[] {
  const ids = activeIds(state);
  const points = ids.map((id) => handPoints(state.hands[id] ?? []));
  const best = Math.min(...points);
  return ids.filter((_, i) => points[i] === best);
}

/** Each winner gets the full sum of the hands of everybody who did not win. */
export function scoreRound(state: State, winnerIds: string[], locked: boolean): RoundResult {
  const ids = activeIds(state);
  const prize = ids
    .filter((id) => !winnerIds.includes(id))
    .reduce((sum, id) => sum + handPoints(state.hands[id] ?? []), 0);
  const lines: ResultLine[] = ids.map((playerId) => {
    const hand = state.hands[playerId] ?? [];
    const gained = winnerIds.includes(playerId) ? prize : 0;
    return {
      playerId,
      hand: [...hand],
      handPoints: handPoints(hand),
      gained,
      total: (state.points[playerId] ?? 0) + gained,
    };
  });
  return { round: state.round, locked, winnerIds, lines };
}

/** Winners of the match after a round, or null when another round is needed. */
export function matchWinners(state: State, result: RoundResult): string[] | null {
  if (state.options.mode === "quick") return result.winnerIds;
  const best = Math.max(...result.lines.map((l) => l.total));
  if (best < state.options.target) return null;
  const top = result.lines.filter((l) => l.total === best);
  // Tied at the top: play another round.
  return top.length === 1 ? top.map((l) => l.playerId) : null;
}

/**
 * Scores for the room, which only uses the order: winners first, then more match points, then the
 * lighter hand (in a quick match only the winner has points, so the hand decides). Ties share a
 * place. Removed players get 0 (no place).
 */
export function roomScores(state: State, playerIds: readonly string[]): Record<string, number> {
  const active = activeIds(state);
  const key = (id: string): [number, number, number] => [
    state.winnerIds.includes(id) ? 1 : 0,
    state.points[id] ?? 0,
    -handPoints(state.hands[id] ?? []),
  ];
  const beats = (a: string, b: string): boolean => {
    const ka = key(a);
    const kb = key(b);
    const i = ka.findIndex((v, n) => v !== kb[n]);
    return i >= 0 && (ka[i] ?? 0) > (kb[i] ?? 0);
  };
  return Object.fromEntries(
    playerIds.map((id) => [
      id,
      active.includes(id) ? active.length - active.filter((o) => beats(o, id)).length : 0,
    ]),
  );
}
