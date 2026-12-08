"use client";

import { cn } from "@party-games/ui";
import { useFullscreen } from "@/lib/device/fullscreen";
import { unlockAudio, useMuted } from "@/lib/sound";
import { strings } from "@/lib/strings";

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick(): void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-[2.75rem] w-[2.75rem] items-center justify-center rounded-xl bg-white/10 text-[1.5rem]",
        "hover:bg-white/20 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
      )}
    >
      {children}
    </button>
  );
}

export function HostToolbar() {
  const { isFullscreen, supported, toggle } = useFullscreen();
  const { muted, toggle: toggleMute } = useMuted();

  return (
    <div className="flex items-center gap-2">
      <ToolButton
        label={muted ? strings.host.unmute : strings.host.mute}
        onClick={() => {
          unlockAudio();
          toggleMute();
        }}
      >
        {muted ? "🔇" : "🔊"}
      </ToolButton>
      {supported && (
        <ToolButton
          label={isFullscreen ? strings.host.exitFullscreen : strings.host.fullscreen}
          onClick={toggle}
        >
          {isFullscreen ? "🗗" : "⛶"}
        </ToolButton>
      )}
    </div>
  );
}
