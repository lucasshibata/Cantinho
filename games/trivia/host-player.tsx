import type { PublicPlayer } from "@party-games/protocol";
import { PlayerAvatar, type PlayerAvatarSize } from "@party-games/ui";

export type Players = readonly PublicPlayer[];

export function nameOf(players: Players, id: string): string {
  return players.find((p) => p.id === id)?.name ?? "?";
}

/** Avatar do jogador, ou nada se ele já saiu da sala. */
export function Avatar({
  players,
  id,
  size = "sm",
}: {
  players: Players;
  id: string;
  size?: PlayerAvatarSize;
}) {
  const player = players.find((p) => p.id === id);
  return player ? <PlayerAvatar player={player} size={size} /> : null;
}
