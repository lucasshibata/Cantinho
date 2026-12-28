"use client";

import { StillDie, pipSkin, useDiceThrow } from "@party-games/dice";
import type { HostView } from "./types";

export const DICE_SKIN = pipSkin({ fill: "#f4f1ff", ink: "#2a1c5c" });

/** The die of the match, thrown in 3D at every roll. The tray stays mounted during the match. */
export function useDie(view: HostView) {
  const { trayRef, flying } = useDiceThrow({
    rollKey: view.rollSeq || null,
    dice: view.die === null ? [] : [{ slot: 0, face: String(view.die) }],
    skin: DICE_SKIN,
  });
  // Waiting for the next roll, the old number fades.
  const old = view.phase === "roll";
  const tray = (className: string) => (
    <div ref={trayRef} className={`shrink-0 leading-none transition-opacity ${old ? "opacity-40" : ""} ${className}`}>
      <StillDie skin={DICE_SKIN} face={view.die ?? 1} slot={0} hidden={flying} />
    </div>
  );
  return { tray, flying };
}
