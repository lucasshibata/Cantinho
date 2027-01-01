import { useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from "react";
import type { Input, PlayerView } from "./types";

/** After this, a message that changed nothing (lost) may be sent again. */
const RESEND_MS = 2_500;
/** A new screen just appeared: a tap that was already on the way is ignored. */
const ARM_MS = 350;

export function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

/** Sends one thing at a time: locked until the step changes, a rejection or a timeout. */
export function useLockedSend(view: PlayerView, rejectedKey: number | null, sendInput: (input: Input) => void) {
  const key = `${view.stepSeq}:${rejectedKey ?? ""}`;
  const [sentOn, setSentOn] = useState<string | null>(null);
  const locked = sentOn === key;
  // The ref also holds back a second tap that arrives before the next render.
  const last = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    if (!sentOn) return;
    const timer = setTimeout(() => setSentOn(null), RESEND_MS);
    return () => clearTimeout(timer);
  }, [sentOn]);

  const send = (input: Input) => {
    const now = performance.now();
    if (last.current?.key === key && now - last.current.at < RESEND_MS) return;
    last.current = { key, at: now };
    setSentOn(key);
    sendInput(input);
  };
  return { send, locked };
}

/** Capture handler that swallows taps right after `screenKey` changes. */
export function useTapGuard(screenKey: string) {
  const shownAt = useRef(0);
  useLayoutEffect(() => {
    shownAt.current = performance.now();
  }, [screenKey]);
  return (event: SyntheticEvent) => {
    if (performance.now() - shownAt.current >= ARM_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };
}
