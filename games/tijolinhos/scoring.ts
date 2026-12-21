import { rackPoints } from "./tiles";
import type { RoundEndReason, RoundLine, State } from "./types";

/** Seats still in the match, in turn order. */
export function activeSeatIds(state: Pick<State, "seatIds" | "removedIds">): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
}

export interface RoundInput {
  playerId: string;
  rack: string[];
}

export interface RoundScoring {
  winnerIds: string[];
  /** Points of the round per player (negative for losers). */
  scores: Record<string, number>;
  rackPoints: Record<string, number>;
}

function emptied(inputs: readonly RoundInput[], points: Record<string, number>, winnerId: string): RoundScoring {
  const scores: Record<string, number> = {};
  let gained = 0;
  for (const { playerId } of inputs) {
    if (playerId === winnerId) continue;
    const loss = points[playerId] ?? 0;
    scores[playerId] = -loss;
    gained += loss;
  }
  scores[winnerId] = gained;
  return { winnerIds: [winnerId], scores, rackPoints: points };
}

function blocked(inputs: readonly RoundInput[], points: Record<string, number>): RoundScoring {
  const lowest = Math.min(...inputs.map((i) => points[i.playerId] ?? 0));
  const tied = inputs.filter((i) => (points[i.playerId] ?? 0) === lowest);
  const fewest = Math.min(...tied.map((i) => i.rack.length));
  const winnerIds = tied.filter((i) => i.rack.length === fewest).map((i) => i.playerId);
  const scores: Record<string, number> = {};
  let pot = 0;
  for (const { playerId } of inputs) {
    if (winnerIds.includes(playerId)) continue;
    const loss = (points[playerId] ?? 0) - lowest;
    scores[playerId] = loss === 0 ? 0 : -loss;
    pot += loss;
  }
  const share = Math.floor(pot / winnerIds.length);
  for (const id of winnerIds) scores[id] = share;
  return { winnerIds, scores, rackPoints: points };
}

/**
 * Round scoring (rule 11). `emptiedId` is who emptied the rack (`emptied` only).
 * - emptied: every other player loses their rack total; the winner gains the sum.
 * - blocked: lowest total wins (tie: fewest tiles; still tied: shared); each loser loses the
 *   difference to the lowest; winners split the total of those differences (floor).
 * - abandoned: nobody scores.
 */
export function scoreRound(
  reason: RoundEndReason,
  inputs: readonly RoundInput[],
  emptiedId: string | null = null,
): RoundScoring {
  const points = Object.fromEntries(inputs.map((i) => [i.playerId, rackPoints(i.rack)]));
  if (reason === "abandoned" || inputs.length === 0) {
    return {
      winnerIds: [],
      scores: Object.fromEntries(inputs.map((i) => [i.playerId, 0])),
      rackPoints: points,
    };
  }
  if (reason === "emptied" && emptiedId !== null) return emptied(inputs, points, emptiedId);
  return blocked(inputs, points);
}

/** The round lines once the totals are known. */
export function buildLines(
  inputs: readonly RoundInput[],
  scoring: RoundScoring,
  totals: Readonly<Record<string, number>>,
): RoundLine[] {
  return inputs.map((i) => ({
    playerId: i.playerId,
    rack: [...i.rack],
    rackPoints: scoring.rackPoints[i.playerId] ?? 0,
    roundScore: scoring.scores[i.playerId] ?? 0,
    total: totals[i.playerId] ?? 0,
  }));
}

/** Highest match total among the given seats (several on a tie). */
export function matchWinners(
  scores: Readonly<Record<string, number>>,
  ids: readonly string[],
): string[] {
  if (ids.length === 0) return [];
  const best = Math.max(...ids.map((id) => scores[id] ?? 0));
  return ids.filter((id) => (scores[id] ?? 0) === best);
}
