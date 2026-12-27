"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import { cn } from "@party-games/ui";
import { DICE_SKIN } from "./dice-skin";

export function Die({ value, className }: { value: number; className?: string }) {
  return <StillDie skin={DICE_SKIN} face={value} className={className} />;
}

/** The two dice of a roll, thrown in 3D when this mounts (use a new `key` for every roll). */
export function useThrownDice(dice: readonly [number, number] | null) {
  const { trayRef, flying } = useDiceThrow({
    rollKey: dice ? "roll" : null,
    dice: (dice ?? []).map((value, slot) => ({ slot, face: String(value) })),
    skin: DICE_SKIN,
    onMount: true,
  });
  const tray = (className: string) => (
    <div ref={trayRef} className={cn("flex justify-center", className)}>
      {(dice ?? []).map((value, slot) => (
        <StillDie key={slot} skin={DICE_SKIN} face={value} slot={slot} hidden={flying} />
      ))}
    </div>
  );
  return { tray, flying };
}
