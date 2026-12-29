"use client";

import { useEffect, useState } from "react";
import { ALL_ART } from "./art";

/** Wait before asking again for a picture that failed: doubles up to the maximum. */
const FIRST_RETRY_MS = 500;
const MAX_RETRY_MS = 8_000;

export const retryDelay = (failures: number): number =>
  Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.max(0, failures - 1));

/** The browser gives up on a picture after one failure; another address makes it try again. */
export const retryUrl = (src: string, tries: number): string =>
  tries === 0 ? src : `${src}?r=${tries}`;

/**
 * Address of a picture that keeps trying: a wifi hiccup must not leave a hole on the screen for
 * the rest of the phase.
 */
export function useArt(src: string): { url: string; onError: () => void } {
  const [state, setState] = useState({ src, tries: 0, failures: 0 });
  const { tries, failures } = state.src === src ? state : { tries: 0, failures: 0 };

  useEffect(() => {
    if (failures <= tries) return;
    const timer = setTimeout(
      () => setState({ src, tries: failures, failures }),
      retryDelay(failures),
    );
    return () => clearTimeout(timer);
  }, [src, tries, failures]);

  return {
    url: retryUrl(src, tries),
    onError: () => setState({ src, tries, failures: tries + 1 }),
  };
}

/** Kept alive for the whole visit: the browser reuses them without asking the network again. */
const kept = new Map<string, HTMLImageElement>();

/** Loads all the art when the game opens, so that no card waits for the network later. */
export function usePreloadArt(): void {
  useEffect(() => {
    for (const src of ALL_ART) {
      if (kept.has(src)) continue;
      const image = new Image();
      // A failed one is dropped: the next screen that mounts this asks again.
      image.onerror = () => kept.delete(src);
      image.src = src;
      kept.set(src, image);
    }
  }, []);
}
