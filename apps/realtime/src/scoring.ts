import type { PublicPlayer, ScoreEntry } from "@party-games/protocol";
import type { GameScores } from "@party-games/game-sdk";

/**
 * Room points by place, the same for every game: games count in very different scales (a bowling
 * match goes to 300, a duel to 3), so their own score only decides the order. Past the end of the
 * list, the last value.
 */
export const PLACE_POINTS: readonly number[] = [100, 60, 40, 30, 20, 10];

/**
 * Turns the scores of one game into room points. Tied players split the points of the places they
 * take (two in 1st: 80 each). A score of 0 or less means "no place" (e.g. no bingo) and earns 0.
 */
export function roomPoints(scores: GameScores): Record<string, number> {
  const valid = Object.entries(scores).map(([id, raw]): [string, number] => [
    id,
    Number.isFinite(raw) ? raw : 0,
  ]);
  return Object.fromEntries(
    valid.map(([id, score]) => {
      if (score <= 0) return [id, 0];
      const above = valid.filter(([, other]) => other > score).length;
      const tied = valid.filter(([, other]) => other === score).length;
      let sum = 0;
      for (let place = above; place < above + tied; place++) {
        sum += PLACE_POINTS[place] ?? PLACE_POINTS.at(-1) ?? 0;
      }
      return [id, Math.round(sum / tied)];
    }),
  );
}

/** Coerces untrusted points from a game into a finite integer (NaN/Infinity become 0). */
export function sanitizePoints(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.round(value);
}

/**
 * Builds the scoreboard for a finished game. Every player in the room gets an entry
 * (spectators gain 0). Ranks use competition ranking: ties share a rank (1, 1, 3).
 * Pure: does not mutate `players`.
 */
export function buildScoreEntries(
  players: readonly Pick<PublicPlayer, "id" | "score">[],
  gained: GameScores,
): ScoreEntry[] {
  const entries = players.map((player) => {
    const points = Object.hasOwn(gained, player.id) ? sanitizePoints(gained[player.id]) : 0;
    return { playerId: player.id, gained: points, total: player.score + points, rank: 0 };
  });
  // Stable sort keeps join order among ties.
  entries.sort((a, b) => b.total - a.total);
  let previousTotal: number | null = null;
  let previousRank = 0;
  entries.forEach((entry, index) => {
    entry.rank = entry.total === previousTotal ? previousRank : index + 1;
    previousTotal = entry.total;
    previousRank = entry.rank;
  });
  return entries;
}
