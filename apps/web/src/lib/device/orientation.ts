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

/** How long one lock attempt may take to turn the screen before the next one is tried. */
const LOCK_ATTEMPT_MS = 1000;
const LOCK_POLL_MS = 100;

function isHeld(to: PhoneOrientation): boolean {
  return window.matchMedia(`(orientation: ${to})`).matches;
}

/** Waits for the screen to really turn. Resolves false after `LOCK_ATTEMPT_MS`. */
async function waitUntilHeld(to: PhoneOrientation): Promise<boolean> {
  for (let waited = 0; waited < LOCK_ATTEMPT_MS; waited += LOCK_POLL_MS) {
    if (isHeld(to)) return true;
    await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS));
  }
  return isHeld(to);
}

/**
 * Goes fullscreen and locks the orientation. Resolves true only if the screen really turned: some
 * browsers (Opera GX on Android) go fullscreen but do not turn, so the answer of `lock` is not
 * trusted (it may also refuse because fullscreen has just started, hence the second attempt).
 */
export async function lockOrientation(to: PhoneOrientation): Promise<boolean> {
  if (!canLockOrientation()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
  } catch {
    return false;
  }
  const orientation = screen.orientation as LockableOrientation;
  for (const target of [to, `${to}-primary`]) {
    try {
      // Not awaited: the promise might never settle. The screen itself tells if it worked.
      orientation.lock?.(target).catch(() => undefined);
    } catch {
      // Refused right away: the next attempt may still work.
    }
    if (await waitUntilHeld(to)) return true;
  }
  // Leaves no half-made lock behind, so that turning the phone by hand can work.
  unlockOrientation();
  return false;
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
