"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { DiceSkin } from "./skin";
import { DICE_THROW_MS } from "./timing";

export interface DiceThrowOptions {
  /** Changes on every roll; null = nothing was rolled yet. */
  rollKey: string | number | null;
  /** The dice of this roll: the face the server rolled and the `data-die-slot` where each one ends. */
  dice: readonly { slot: number; face: string }[];
  skin: DiceSkin;
  /** Also throw the roll that is already there on mount (for components mounted by the roll). */
  onMount?: boolean;
}

const loadScene = () => import("./scene");

/**
 * Throws 3D dice over the page. Put `trayRef` around the still dice, mark each with
 * `data-die-slot={i}` and keep the thrown ones invisible (`visibility`, they need their size) while
 * `flying`; the result must also wait for it. Without WebGL, with reduced motion or if anything
 * fails, `flying` just ends and the still dice show the result.
 */
export function useDiceThrow<T extends HTMLElement = HTMLDivElement>({
  rollKey,
  dice,
  skin,
  onMount = false,
}: DiceThrowOptions): { trayRef: RefObject<T | null>; flying: boolean } {
  const trayRef = useRef<T | null>(null);
  const [landed, setLanded] = useState(onMount ? null : rollKey);
  const flying = rollKey !== null && rollKey !== landed;

  useEffect(() => {
    void loadScene()
      .then((scene) => scene.prepareDice(skin))
      .catch(() => undefined);
  }, [skin]);

  const latest = useRef(dice);
  useLayoutEffect(() => {
    latest.current = dice;
  });

  // Layout effect: the 3D dice leave in the same frame in which the still ones show (and maybe
  // move, if the page changes with the result).
  useLayoutEffect(() => {
    if (!flying) return;
    const tray = trayRef.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let takeOff: (() => void) | null = null;
    const startedAt = performance.now();
    const land = () => setLanded(rollKey);
    // A timer and not the last frame: a phone with the screen off draws no frames.
    const timer = setTimeout(land, tray && !still ? DICE_THROW_MS : 0);
    if (tray && !still) {
      const thrown = latest.current.flatMap(({ slot, face }) => {
        const element = tray.querySelector<HTMLElement>(`[data-die-slot="${slot}"]`);
        return element ? [{ face, slot: element }] : [];
      });
      loadScene()
        .then((scene) => scene.throwDice(thrown, skin, startedAt, () => cancelled))
        .then((stop) => {
          if (cancelled) stop();
          else takeOff = stop;
        })
        .catch(land);
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      takeOff?.();
    };
  }, [flying, rollKey, skin]);

  return { trayRef, flying };
}
