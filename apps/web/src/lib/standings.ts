import type { PublicPlayer } from "@party-games/protocol";

export interface Standing {
  player: PublicPlayer;
  /** 1-based; tied players share it (1, 1, 3). */
  rank: number;
}

/** Room ranking by accumulated points. Bots only show up once they have points. */
export function buildStandings(players: readonly PublicPlayer[]): Standing[] {
  const listed = players.filter((p) => !p.isBot || p.score > 0);
  return [...listed]
    .sort((a, b) => b.score - a.score)
    .map((player) => ({
      player,
      rank: 1 + listed.filter((other) => other.score > player.score).length,
    }));
}
