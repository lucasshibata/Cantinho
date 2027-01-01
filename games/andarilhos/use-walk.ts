"use client";

import { useEffect, useRef, useState } from "react";
import { walkPosition } from "./host-logic";
import type { HostView } from "./types";

export interface Walking {
  playerId: string;
  /** Space the piece is on right now. */
  position: number;
  /** Spaces walked so far. */
  step: number;
}

const stillPlease = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * The server puts the seat at the destination at once; the screen walks there space by space.
 * Opening the page in the middle of a walk (or asking for less motion) shows a still board.
 */
export function useWalk(view: HostView): Walking | null {
  const { walk } = view;
  const key = walk ? view.stepSeq : null;
  const done = useRef(key);
  const [anim, setAnim] = useState<{ key: number; step: number } | null>(null);
  const total = walk ? walk.to - walk.from : 0;
  const ms = walk?.ms ?? 0;

  useEffect(() => {
    if (key === null || done.current === key || total <= 0 || stillPlease()) return;
    // The first render shows the start; each timer moves one space.
    const timers = Array.from({ length: total }, (_, i) =>
      setTimeout(
        () => {
          setAnim({ key, step: i + 1 });
          if (i + 1 === total) done.current = key;
        },
        (ms / total) * (i + 0.15),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [key, total, ms]);

  if (!walk || key === null || done.current === key) return null;
  const step = anim?.key === key ? anim.step : 0;
  return { playerId: walk.playerId, position: walkPosition(walk, step), step };
}
