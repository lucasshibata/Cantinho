"use client";

import { useSyncExternalStore } from "react";

/** A phone or tablet held upright (touch screen, taller than wide). PCs never match. */
const PORTRAIT_TOUCH = "(orientation: portrait) and (pointer: coarse)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PORTRAIT_TOUCH);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a touch device held in portrait. False during SSR. */
export function useIsPortraitTouch(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PORTRAIT_TOUCH).matches,
    () => false,
  );
}

type LockableOrientation = ScreenOrientation & { lock?: (orientation: string) => Promise<void> };

/** Only Android browsers can lock the orientation (and only in fullscreen). iOS cannot. */
export function canLockLandscape(): boolean {
  if (typeof screen === "undefined" || typeof document === "undefined") return false;
  const orientation = screen.orientation as LockableOrientation | undefined;
  return (
    typeof orientation?.lock === "function" &&
    typeof document.documentElement.requestFullscreen === "function"
  );
}

/** Goes fullscreen and locks landscape. Resolves false when the browser refuses. */
export async function lockLandscape(): Promise<boolean> {
  if (!canLockLandscape()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await (screen.orientation as LockableOrientation).lock?.("landscape");
    return true;
  } catch {
    return false;
  }
}
