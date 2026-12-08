import { CharacterPortrait } from "@party-games/characters";
import type { PublicPlayer } from "@party-games/protocol";
import type { CSSProperties } from "react";
import { cn } from "./cn";

const sizes = {
  xs: "h-7 w-7 text-base ring-2",
  sm: "h-10 w-10 text-xl ring-[3px]",
  md: "h-14 w-14 text-3xl ring-4",
  lg: "h-24 w-24 text-5xl ring-4",
} as const;

export type PlayerAvatarSize = keyof typeof sizes;

export interface PlayerAvatarProps {
  player: Pick<PublicPlayer, "avatar" | "color" | "name" | "connected">;
  size?: PlayerAvatarSize;
  showName?: boolean;
  className?: string;
}

/** Background of the avatar disc: a light tint, so the outfit (player color) stands out. */
export function avatarDiscStyle(color: string): CSSProperties {
  return {
    background: `radial-gradient(circle at 50% 30%, #ffffff 0%, color-mix(in srgb, ${color} 40%, #ffffff) 70%)`,
    ["--tw-ring-color" as string]: color,
  };
}

/** 3D character portrait on a colored disc; dimmed when the player is disconnected. */
export function PlayerAvatar({
  player,
  size = "md",
  showName = false,
  className,
}: PlayerAvatarProps) {
  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-full",
          sizes[size],
          !player.connected && "opacity-40 grayscale",
        )}
        style={avatarDiscStyle(player.color)}
        aria-hidden="true"
      >
        <CharacterPortrait
          avatar={player.avatar}
          color={player.color}
          className="flex h-full w-full items-center justify-center object-cover"
        />
      </div>
      {showName && (
        <span className="max-w-[8rem] truncate text-sm font-bold text-white">
          {player.name}
          {!player.connected && <span className="sr-only"> (desconectado)</span>}
        </span>
      )}
    </div>
  );
}

/** Small avatar meant to sit inside a line of text (replaces the emoji in sentences). */
export function InlineAvatar({
  player,
  className,
}: {
  player: Pick<PublicPlayer, "avatar" | "color">;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[1.4em] w-[1.4em] shrink-0 items-center justify-center overflow-hidden rounded-full align-[-0.3em] ring-2",
        className,
      )}
      style={avatarDiscStyle(player.color)}
      aria-hidden="true"
    >
      <CharacterPortrait
        avatar={player.avatar}
        color={player.color}
        className="flex h-full w-full items-center justify-center object-cover text-[0.8em]"
      />
    </span>
  );
}
