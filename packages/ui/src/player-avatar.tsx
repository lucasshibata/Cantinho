import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "./cn";

const sizes = {
  sm: "h-10 w-10 text-xl",
  md: "h-14 w-14 text-3xl",
  lg: "h-24 w-24 text-5xl",
} as const;

export interface PlayerAvatarProps {
  player: Pick<PublicPlayer, "avatar" | "color" | "name" | "connected">;
  size?: keyof typeof sizes;
  showName?: boolean;
  className?: string;
}

/** Emoji avatar on a colored disc; dimmed when the player is disconnected. */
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
          "flex items-center justify-center rounded-full ring-4 ring-white/20",
          sizes[size],
          !player.connected && "opacity-40 grayscale",
        )}
        style={{ backgroundColor: player.color }}
        aria-hidden="true"
      >
        {player.avatar}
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
