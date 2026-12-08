import type { PublicPlayer, ScoreEntry } from "@party-games/protocol";
import type { GameScores } from "@party-games/game-sdk";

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
