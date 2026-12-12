"use client";
/** Monster identity: the player's avatar plus the monster name. The final art replaces this file. */
import type { PublicPlayer } from "@party-games/protocol";
import { PlayerAvatar, cn } from "@party-games/ui";
import { MONSTER_NAMES } from "./constants";

export interface MonsterBadgeProps {
  player: PublicPlayer | undefined;
  monsterIndex: number;
  size?: "sm" | "md" | "lg";
}

const AVATAR_SIZE = { sm: "sm", md: "md", lg: "lg" } as const;
const MONSTER_TEXT = { sm: "text-sm", md: "text-lg", lg: "text-3xl" } as const;
const PLAYER_TEXT = { sm: "text-xs", md: "text-sm", lg: "text-xl" } as const;

export function MonsterBadge({ player, monsterIndex, size = "md" }: MonsterBadgeProps) {
  const monster = MONSTER_NAMES[monsterIndex % MONSTER_NAMES.length] ?? "Monstro";
  return (
    <div className="flex min-w-0 items-center gap-2">
      {player && <PlayerAvatar player={player} size={AVATAR_SIZE[size]} />}
      <div className="flex min-w-0 flex-col leading-tight">
        <span className={cn("truncate font-black text-white", MONSTER_TEXT[size])}>{monster}</span>
        <span className={cn("truncate font-semibold text-white/85", PLAYER_TEXT[size])}>
          {player?.name ?? "Jogador"}
        </span>
      </div>
    </div>
  );
}
