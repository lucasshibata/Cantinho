"use client";
/** Creature identity: its portrait (`art.ts`), the creature name and the player (small avatar + name). */
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { creatureArtUrl } from "./art";
import { MONSTER_NAMES } from "./constants";

export interface MonsterBadgeProps {
  player: PublicPlayer | undefined;
  monsterIndex: number;
  size?: "sm" | "md" | "lg";
}

const PORTRAIT_SIZE = { sm: "h-12 w-12", md: "h-16 w-16", lg: "h-28 w-28" } as const;
const MONSTER_TEXT = { sm: "text-sm", md: "text-lg", lg: "text-3xl" } as const;
const PLAYER_TEXT = { sm: "text-xs", md: "text-sm", lg: "text-xl" } as const;

/** Just the creature art, facing right. */
export function CreaturePortrait({
  monsterIndex,
  className,
}: {
  monsterIndex: number;
  className?: string;
}) {
  return (
    <img
      src={creatureArtUrl(monsterIndex)}
      alt=""
      draggable={false}
      className={cn("shrink-0 select-none object-contain drop-shadow-md", className)}
    />
  );
}

export function MonsterBadge({ player, monsterIndex, size = "md" }: MonsterBadgeProps) {
  const monster = MONSTER_NAMES[monsterIndex % MONSTER_NAMES.length] ?? "Lenda";
  return (
    <div className="flex min-w-0 items-center gap-2">
      <CreaturePortrait monsterIndex={monsterIndex} className={PORTRAIT_SIZE[size]} />
      <div className="flex min-w-0 flex-col leading-tight">
        <span className={cn("truncate font-black text-white", MONSTER_TEXT[size])}>{monster}</span>
        <span
          className={cn(
            "inline-flex min-w-0 items-center gap-1 font-semibold text-white/85",
            PLAYER_TEXT[size],
          )}
        >
          {player && <InlineAvatar player={player} />}
          <span className="truncate">{player?.name ?? "Jogador"}</span>
        </span>
      </div>
    </div>
  );
}
