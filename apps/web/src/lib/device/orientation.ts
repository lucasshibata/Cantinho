"use client";

import { useSyncExternalStore } from "react";

/** A phone or tablet held upright (touch screen, taller than wide). PCs never match. */
const PORTRAIT_TOUCH = "(orientation: portrait) and (pointer: coarse)";
/** A PHONE held sideways (short screen): tablets lying down are fine for portrait games. */
const LANDSCAPE_PHONE = "(orientation: landscape) and (pointer: coarse) and (max-height: 500px)";

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** True on a touch device held in portrait. False during SSR. */
export function useIsPortraitTouch(): boolean {
  return useMediaQuery(PORTRAIT_TOUCH);
}

/** True on a phone held sideways. False during SSR. */
export function useIsLandscapePhone(): boolean {
  return useMediaQuery(LANDSCAPE_PHONE);
}

export type PhoneOrientation = "landscape" | "portrait";

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

/** Only Android browsers can lock the orientation (and only in fullscreen). iOS cannot. */
export function canLockOrientation(): boolean {
  if (typeof screen === "undefined" || typeof document === "undefined") return false;
  const orientation = screen.orientation as LockableOrientation | undefined;
  return (
    typeof orientation?.lock === "function" &&
    typeof document.documentElement.requestFullscreen === "function"
  );
}

/** Goes fullscreen and locks the orientation. Resolves false when the browser refuses. */
export async function lockOrientation(to: PhoneOrientation): Promise<boolean> {
  if (!canLockOrientation()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await (screen.orientation as LockableOrientation).lock?.(to);
    return true;
  } catch {
    return false;
  }
}

/** Releases a lock made by `lockOrientation` (e.g. a landscape game ended). Never throws. */
export function unlockOrientation(): void {
  if (typeof screen === "undefined") return;
  try {
    (screen.orientation as LockableOrientation | undefined)?.unlock?.();
  } catch {
    // Not locked, or not supported: nothing to release.
  }
}
