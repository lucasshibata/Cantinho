"use client";

import { Icon, cn } from "@party-games/ui";
import { strings } from "@/lib/strings";

interface LeaveButtonProps {
  onLeave(): void;
  /** `compact` is the slim in-game version. */
  compact?: boolean;
}

/** Leaves the room for good (asks first, since the seat is lost). */
export function LeaveButton({ onLeave, compact }: LeaveButtonProps) {
  return (
    <button
      type="button"
      onClick={() => {
        if (window.confirm(strings.controller.leaveConfirm)) onLeave();
      }}
      className={cn(
        "touch-manipulation rounded-xl bg-ink-2/85 font-bold text-white ring-1 ring-white/30",
        "hover:text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
        compact ? "px-2 py-1 text-sm" : "min-h-12 px-4 text-lg",
      )}
    >
      <Icon name="exit" /> {compact ? "Sair" : strings.controller.leaveButton}
    </button>
  );
}
