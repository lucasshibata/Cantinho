import { CONFIG } from "./config";
import type { FinalEntry, GameTitle } from "./types";

/** Fisher–Yates shuffle on a copy. `random` returns a float in [0, 1). */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return result;
}

/** Picks `count` distinct prompts in random order. */
export function pickPrompts(
  pool: readonly string[],
  count: number,
  random: () => number,
): string[] {
  return shuffle([...new Set(pool)], random).slice(0, count);
}

export interface RoundResult {
  /** Every participant with their vote count, most voted first. */
  counts: { playerId: string; votes: number }[];
  /** Most-voted players (ties share the title). Empty when nobody voted. */
  winnerIds: string[];
  nobodyVoted: boolean;
  /** Voters who picked a winner. */
  majorityVoterIds: string[];
  /** Points earned this round, only for players who scored. */
  gained: Record<string, number>;
}

/**
 * Scores one round. `votes` maps voter id -> target id. Votes from or to someone who is not
 * in `participantIds`, and self votes, are ignored.
 */
export function scoreRound(
  votes: Readonly<Record<string, string>>,
  participantIds: readonly string[],
): RoundResult {
  const valid = new Set(participantIds);
  const tally = new Map<string, number>(participantIds.map((id) => [id, 0]));
  const accepted: [string, string][] = [];
  for (const [voter, target] of Object.entries(votes)) {
    if (!valid.has(voter) || !valid.has(target) || voter === target) continue;
    accepted.push([voter, target]);
    tally.set(target, (tally.get(target) ?? 0) + 1);
  }

  const counts = participantIds
    .map((playerId) => ({ playerId, votes: tally.get(playerId) ?? 0 }))
    .sort((a, b) => b.votes - a.votes); // stable: ties keep participant order
  const top = counts[0]?.votes ?? 0;
  const nobodyVoted = top === 0;
  const winnerIds = nobodyVoted ? [] : counts.filter((c) => c.votes === top).map((c) => c.playerId);
  const winners = new Set(winnerIds);
  const majorityVoterIds = accepted
    .filter(([, target]) => winners.has(target))
    .map(([voter]) => voter);

  const gained: Record<string, number> = {};
  for (const voter of majorityVoterIds)
    gained[voter] = (gained[voter] ?? 0) + CONFIG.majorityPoints;
  for (const winner of winnerIds) gained[winner] = (gained[winner] ?? 0) + CONFIG.electedPoints;

  return { counts, winnerIds, nobodyVoted, majorityVoterIds, gained };
}

/** Ranking by points (ties share a rank), then by times elected. */
export function buildRanking(
  participantIds: readonly string[],
  points: Readonly<Record<string, number>>,
  elected: Readonly<Record<string, number>>,
): FinalEntry[] {
  const entries = participantIds
    .map((playerId) => ({
      playerId,
      points: points[playerId] ?? 0,
      timesElected: elected[playerId] ?? 0,
    }))
    .sort((a, b) => b.points - a.points);
  let rank = 0;
  return entries.map((entry, index) => {
    if (index === 0 || entry.points !== entries[index - 1]?.points) rank = index + 1;
    return { ...entry, rank };
  });
}

function topBy(
  participantIds: readonly string[],
  counter: Readonly<Record<string, number>>,
): { playerIds: string[]; count: number } | null {
  const max = Math.max(0, ...participantIds.map((id) => counter[id] ?? 0));
  if (max === 0) return null;
  return { playerIds: participantIds.filter((id) => (counter[id] ?? 0) === max), count: max };
}

/** Fun titles: who was elected most, and who most often voted with the majority. */
export function buildTitles(
  participantIds: readonly string[],
  elected: Readonly<Record<string, number>>,
  majorityHits: Readonly<Record<string, number>>,
): GameTitle[] {
  const titles: GameTitle[] = [];
  const mostElected = topBy(participantIds, elected);
  if (mostElected)
    titles.push({ id: "most-elected", label: "Alvo favorito da galera", ...mostElected });
  const inSync = topBy(participantIds, majorityHits);
  if (inSync) titles.push({ id: "in-sync", label: "Mente coletiva", ...inSync });
  return titles;
}
