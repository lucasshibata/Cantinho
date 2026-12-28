"use client";

import { useState } from "react";
import { BigButton, Icon } from "@party-games/ui";
import {
  canLockOrientation,
  lockOrientation,
  useIsLandscapePhone,
  useIsPortraitTouch,
  type PhoneOrientation,
} from "@/lib/device/orientation";
import { useIsClient } from "@/lib/device/use-is-client";
import { strings } from "@/lib/strings";
import { LeaveButton } from "./leave-button";

interface RotatePromptProps {
  /** How the game must be played: the prompt covers the screen while the phone is held otherwise. */
  to: PhoneOrientation;
  onLeave(): void;
}

/**
 * Covers the controller while the phone is held the wrong way for the game (`orientation` in the
 * web game registry). Android can rotate by itself (fullscreen + orientation lock); iOS cannot,
 * so the player turns the phone. Some Android browsers refuse to rotate (Opera GX): after a failed
 * try, the prompt explains how to turn it by hand. It cannot be dismissed; leaving stays possible.
 */
export function RotatePrompt({ to, onLeave }: RotatePromptProps) {
  const isClient = useIsClient();
  const portrait = useIsPortraitTouch();
  const landscapePhone = useIsLandscapePhone();
  const [lockState, setLockState] = useState<"idle" | "trying" | "failed">("idle");
  const wrong = to === "landscape" ? portrait : landscapePhone;
  if (!isClient || !wrong) return null;
  const canLock = canLockOrientation();
  const upright = to === "portrait";
  const rotate = async () => {
    setLockState("trying");
    setLockState((await lockOrientation(to)) ? "idle" : "failed");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rotate-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink/95 p-8 text-center text-white landscape:gap-3 landscape:p-4"
    >
      <Icon
        name="phone"
        className={
          upright
            ? "animate-turn-upright text-6xl text-amber-300"
            : "animate-turn-sideways text-8xl text-amber-300"
        }
      />
      <h2 id="rotate-title" className="text-3xl font-black">
        {upright ? strings.controller.uprightTitle : strings.controller.rotateTitle}
      </h2>
      <p className="text-lg font-bold text-white/85">
        {upright ? strings.controller.uprightBody : strings.controller.rotateBody}
      </p>
      <div className="flex w-full max-w-xs flex-col gap-3">
        {canLock ? (
          <>
            {lockState === "failed" && (
              <p role="status" className="text-base font-semibold text-amber-300">
                {strings.controller.rotateFailedHint}
              </p>
            )}
            <BigButton disabled={lockState === "trying"} onClick={() => void rotate()}>
              {strings.controller.rotateLock}
            </BigButton>
          </>
        ) : (
          <p className="text-base font-semibold text-white/85">
            {strings.controller.rotateIosHint}
          </p>
        )}
      </div>
      <div className="absolute left-[max(1rem,env(safe-area-inset-left))] top-[max(1rem,env(safe-area-inset-top))]">
        <LeaveButton onLeave={onLeave} compact />
      </div>
    </div>
  );
}
