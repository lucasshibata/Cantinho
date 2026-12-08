"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useIsClient } from "./use-is-client";

function subscribe(onChange: () => void): () => void {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

export function useFullscreen(): { isFullscreen: boolean; supported: boolean; toggle: () => void } {
  const isClient = useIsClient();
  const isFullscreen = useSyncExternalStore(
    subscribe,
    () => document.fullscreenElement !== null,
    () => false,
  );

  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen().catch(() => undefined);
  }, []);

  const supported = isClient && typeof document.documentElement.requestFullscreen === "function";
  return { isFullscreen, supported, toggle };
}
