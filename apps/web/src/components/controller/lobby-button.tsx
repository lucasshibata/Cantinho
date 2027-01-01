"use client";

import { Icon, cn } from "@party-games/ui";
import { strings } from "@/lib/strings";

interface LobbyButtonProps {
  /** Opens the question: the match ends for everybody. */
  onAsk(): void;
  /** `compact` is the slim in-game version. */
  compact?: boolean;
}

/** VIP only: takes the whole room back to the lobby, like the button of the TV. */
export function LobbyButton({ onAsk, compact }: LobbyButtonProps) {
  return (
    <button
      type="button"
      aria-label={strings.controller.backToLobbyVip}
      onClick={onAsk}
      className={cn(
        "touch-manipulation rounded-xl bg-ink-2/85 text-white ring-1 ring-white/30",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
        compact ? "px-2 py-1 text-sm" : "min-h-12 px-4 text-lg",
      )}
    >
      <Icon name="back" /> {strings.controller.lobbyShort}
    </button>
  );
}
