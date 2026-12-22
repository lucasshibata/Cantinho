"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFullscreen } from "@/lib/device/fullscreen";
import { MENU_SOUNDS } from "@/lib/menu-sounds";
import { playClip, unlockAudio, useMuted } from "@/lib/sound";
import { strings } from "@/lib/strings";

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-[2.75rem] w-[2.75rem] items-center justify-center rounded-xl bg-ink-2/85 text-[1.5rem] text-white ring-2 ring-white/30 backdrop-blur-sm",
        "hover:bg-ink-3 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
      )}
    >
      {children}
    </button>
  );
}

export function HostToolbar() {
  const { isFullscreen, supported, toggle } = useFullscreen();
  const { muted, toggle: toggleMute } = useMuted();
  const router = useRouter();

  return (
    <div className="flex items-center gap-2">
      <ToolButton
        label={muted ? strings.host.unmute : strings.host.mute}
        onClick={() => {
          unlockAudio();
          toggleMute();
          // Only heard when the sound was just turned back on.
          playClip(MENU_SOUNDS.tap);
        }}
      >
        <Icon name={muted ? "mute" : "sound"} />
      </ToolButton>
      <ToolButton
        label={strings.host.leave}
        onClick={() => {
          if (window.confirm(strings.host.leaveConfirm)) router.push("/");
        }}
      >
        <Icon name="exit" />
      </ToolButton>
      {supported && (
        <ToolButton
          label={isFullscreen ? strings.host.exitFullscreen : strings.host.fullscreen}
          onClick={() => {
            playClip(MENU_SOUNDS.tap);
            toggle();
          }}
        >
          <Icon name={isFullscreen ? "windowed" : "fullscreen"} />
        </ToolButton>
      )}
    </div>
  );
}
