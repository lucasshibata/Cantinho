"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { HOST } from "./host-texts";
import { GuildEmblem } from "./look";
import type { SeatView } from "./types";

export interface Who {
  name: string;
  color: string;
  guild: number;
  player: PublicPlayer | undefined;
}

export type WhoFn = (playerId: string) => Who;

export function makeWho(seats: readonly SeatView[], players: readonly PublicPlayer[]): WhoFn {
  return (playerId) => {
    const player = players.find((p) => p.id === playerId);
    return {
      name: player?.name ?? HOST.player,
      color: player?.color ?? "#94a3b8",
      guild: seats.find((s) => s.playerId === playerId)?.guild ?? 0,
      player,
    };
  };
}

/** Emblem, avatar and name of a player on one line; the name is cut when it does not fit. */
export function PlayerTag({ who, className }: { who: Who; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-[0.35em] font-black", className)}>
      <GuildEmblem guild={who.guild} color={who.color} className="align-middle" />
      {who.player && <InlineAvatar player={who.player} />}
      <span className="min-w-0 truncate">{who.name}</span>
    </span>
  );
}
