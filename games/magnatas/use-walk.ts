"use client";

import { useEffect, useRef, useState } from "react";
import { walkStepMs } from "./constants";
import type { Motion } from "./types";

/** Ms of the single hop to the jail. */
const JUMP_MS = 700;

export interface Walk {
  /** The last motion is still being shown: its results must wait. */
  walking: boolean;
  playerId: string | null;
  /** Where the walking pawn is drawn now. */
  position: number;
  /** Duration of the CSS transition between two spaces. */
  stepMs: number;
}

/**
 * The server moves the pawn at once; the TV walks it space by space. `hold` (dice in the air) keeps
 * it where it was. A motion already there on mount is not replayed.
 */
export function useWalk(motion: Motion | null, hold: boolean): Walk {
  const seq = motion?.seq ?? 0;
  const done = useRef(seq);
  const [anim, setAnim] = useState({ seq, step: 0, finished: true });
  const spaces = motion?.path.length ?? 0;
  const stepMs = motion?.jump ? JUMP_MS : walkStepMs(spaces);

  useEffect(() => {
    if (hold || done.current === seq) return;
    const timers = Array.from({ length: spaces }, (_, i) =>
      setTimeout(() => setAnim({ seq, step: i + 1, finished: false }), i * stepMs),
    );
    timers.push(
      setTimeout(() => {
        done.current = seq;
        setAnim({ seq, step: spaces, finished: true });
      }, spaces * stepMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [seq, spaces, stepMs, hold]);

  const current = anim.seq === seq ? anim : { seq, step: 0, finished: false };
  if (!motion || current.finished) return { walking: false, playerId: null, position: 0, stepMs };
  const position = current.step === 0 ? motion.from : (motion.path[current.step - 1] ?? motion.from);
  return { walking: true, playerId: motion.playerId, position, stepMs };
}
