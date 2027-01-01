"use client";

import { useEffect, type CSSProperties } from "react";

/**
 * 9-slice frame: the corners keep their shape and the middle stretches, whatever the size of the box.
 * `slice`: corner in pixels of the picture; `corner`: the same corner on the screen. The picture gives
 * the outline: no `bg-`, `ring-` or `rounded-` on the same element. `color` holds the texts until the
 * picture arrives.
 */
export function artFrame(src: string, slice: number, corner: string, color: string): CSSProperties {
  return {
    border: "1px solid transparent",
    borderImage: `url("${src}") ${slice} fill / ${corner} stretch`,
    borderRadius: corner,
    backgroundColor: color,
    backgroundClip: "padding-box",
  };
}

const RETRY_MS = 2_000;
const MAX_TRIES = 5;
/** Kept alive for the whole visit: the browser reuses them without asking the network again. */
const kept = new Map<string, HTMLImageElement>();

function load(src: string, tries = 1): void {
  const image = new Image();
  image.onerror = () => {
    if (tries < MAX_TRIES) setTimeout(() => load(src, tries + 1), RETRY_MS * tries);
    else kept.delete(src);
  };
  image.src = src;
  kept.set(src, image);
}

/** Loads the art of a game when it opens. `sources` must be a constant. */
export function usePreloadArt(sources: readonly string[]): void {
  useEffect(() => {
    for (const src of sources) if (!kept.has(src)) load(src);
  }, [sources]);
}
