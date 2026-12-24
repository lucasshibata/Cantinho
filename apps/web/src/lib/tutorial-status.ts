import type { PublicPlayer, TutorialInfo } from "@party-games/protocol";

export interface TutorialStatus {
  /** Who will play, in room order. */
  seated: PublicPlayer[];
  readyIds: ReadonlySet<string>;
  /** Connected players who have not pressed "Estou pronto!" (dropped phones are not waited for). */
  missing: PublicPlayer[];
}

export function tutorialStatus(
  tutorial: TutorialInfo,
  players: readonly PublicPlayer[],
): TutorialStatus {
  const seated = players.filter((p) => tutorial.playerIds.includes(p.id));
  const readyIds = new Set(tutorial.readyIds);
  return { seated, readyIds, missing: seated.filter((p) => p.connected && !readyIds.has(p.id)) };
}
