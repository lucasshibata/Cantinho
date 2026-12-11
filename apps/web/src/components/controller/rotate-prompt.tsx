"use client";

import { BigButton, Icon } from "@party-games/ui";
import { useState } from "react";
import { canLockLandscape, lockLandscape, useIsPortraitTouch } from "@/lib/device/orientation";
import { useIsClient } from "@/lib/device/use-is-client";
import { strings } from "@/lib/strings";

/**
 * Covers the controller while a landscape game is held upright on a phone. Android can rotate
 * by itself (fullscreen + orientation lock); iOS cannot, so the player turns the phone. The
 * player may also dismiss it and keep playing upright (the game still has a portrait layout).
 */
export function RotatePrompt() {
  const isClient = useIsClient();
  const portrait = useIsPortraitTouch();
  const [dismissed, setDismissed] = useState(false);
  if (!isClient || !portrait || dismissed) return null;
  const canLock = canLockLandscape();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rotate-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink/95 p-8 text-center text-white"
    >
      <Icon name="phone" className="animate-turn-sideways text-8xl text-amber-300" />
      <h2 id="rotate-title" className="text-3xl font-black">
        {strings.controller.rotateTitle}
      </h2>
      <p className="text-lg font-bold text-white/85">{strings.controller.rotateBody}</p>
      <div className="flex w-full max-w-xs flex-col gap-3">
        {canLock ? (
          <BigButton onClick={() => void lockLandscape()}>
            {strings.controller.rotateLock}
          </BigButton>
        ) : (
          <p className="text-base font-semibold text-white/85">
            {strings.controller.rotateIosHint}
          </p>
        )}
        <BigButton variant="secondary" onClick={() => setDismissed(true)}>
          {strings.controller.rotateKeepPortrait}
        </BigButton>
      </div>
    </div>
  );
}
