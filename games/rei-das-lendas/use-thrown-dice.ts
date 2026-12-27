"use client";

import { useDiceThrow } from "@party-games/dice";
import { useState, type RefObject } from "react";
import { DICE_SKIN } from "./dice-skin";
import { isGameEvent, type Die, type Face } from "./types";

interface Roll {
  key: number;
  dice: { slot: number; face: Face }[];
}

export interface ThrownDice<V> {
  /** The view to draw: while the dice fly it stays as it was, not to tell the result before them. */
  shown: V;
  trayRef: RefObject<HTMLDivElement | null>;
  flying: boolean;
  /** Dice in the air (their still image is hidden). */
  inAir: ReadonlySet<number>;
}

/** Throws in 3D the dice of each new "rolled" event, on the TV and on the phones. */
export function useThrownDice<V extends { dice: Die[] }>(
  view: V,
  lastEvent: { key: number; event: unknown } | null,
): ThrownDice<V> {
  const [roll, setRoll] = useState<Roll | null>(null);
  const [settled, setSettled] = useState(view);
  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  if (lastEvent && event?.type === "rolled" && roll?.key !== lastEvent.key) {
    const { faces, rolledIndexes } = event;
    setRoll({
      key: lastEvent.key,
      dice: rolledIndexes.map((slot) => ({ slot, face: faces[slot] ?? "1" })),
    });
  }
  const { trayRef, flying } = useDiceThrow({
    rollKey: roll?.key ?? null,
    dice: roll?.dice ?? [],
    skin: DICE_SKIN,
  });
  if (!flying && settled !== view) setSettled(view);
  const thrown = new Map(flying ? roll?.dice.map((die) => [die.slot, die.face]) : []);
  // The hidden dice already carry their new faces, so the images are ready when they show.
  const waiting = () => ({
    ...settled,
    dice: settled.dice.map((die, i) => ({ ...die, face: thrown.get(i) ?? die.face })),
  });
  return {
    shown: flying ? waiting() : view,
    trayRef,
    flying,
    inAir: new Set(thrown.keys()),
  };
}
