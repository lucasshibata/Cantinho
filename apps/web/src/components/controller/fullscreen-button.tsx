"use client";

import { Icon, cn } from "@party-games/ui";
import { useFullscreen } from "@/lib/device/fullscreen";
import { strings } from "@/lib/strings";

/**
 * Puts the phone in fullscreen and back. Hidden where the browser has no Fullscreen API for pages
 * (iPhone Safari): there the player can add the site to the home screen instead.
 */
export function FullscreenButton({ compact }: { compact?: boolean }) {
  const { isFullscreen, supported, toggle } = useFullscreen();
  if (!supported) return null;
  const label = isFullscreen ? strings.host.exitFullscreen : strings.host.fullscreen;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      aria-pressed={isFullscreen}
      title={label}
      className={cn(
        "touch-manipulation rounded-xl font-bold text-white",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
        // In-game: just the icon, next to the sound button (the bar must stay thin).
        compact ? "px-2 py-1 text-lg" : "min-h-12 bg-ink-2/85 px-4 text-lg ring-1 ring-white/30",
      )}
    >
      <Icon name={isFullscreen ? "windowed" : "fullscreen"} />
      {!compact && <> {label}</>}
    </button>
  );
}
