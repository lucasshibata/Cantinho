import { useCallback, useEffect, useRef, useState } from "react";
import type { Input, PlayerView } from "./types";

/** After this, a message that changed nothing (lost) may be sent again. */
const RESEND_MS = 2_000;
/** Buttons just appeared: a tap that was already on the way is ignored. */
const ARM_MS = 350;

export function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

/** Sends one thing at a time: locked until the view changes. */
export function useLockedSend(view: PlayerView, sendInput: (input: Input) => void) {
  const [sentOn, setSentOn] = useState<PlayerView | null>(null);
  const locked = sentOn === view;
  // The ref also holds back a second tap that arrives before the next render.
  const last = useRef<{ view: PlayerView; at: number } | null>(null);

  useEffect(() => {
    if (!sentOn) return;
    const timer = setTimeout(() => setSentOn(null), RESEND_MS);
    return () => clearTimeout(timer);
  }, [sentOn]);

  const send = (input: Input) => {
    const now = performance.now();
    if (last.current?.view === view && now - last.current.at < RESEND_MS) return;
    last.current = { view, at: now };
    setSentOn(view);
    sendInput(input);
  };
  return { send, locked };
}

/** `ready()` is false right after the component appeared (remount it with `key` for each window). */
export function useArmed(): () => boolean {
  const shownAt = useRef<number | null>(null);
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);
  return useCallback(() => shownAt.current !== null && performance.now() - shownAt.current >= ARM_MS, []);
}
