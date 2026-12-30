"use client";

import { DICE_THROW_MS, StillDie, useDiceThrow } from "@party-games/dice";
import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { WEAPONS, isWeapon } from "./constants";
import { DICE_SKIN } from "./dice-skin";
import type { LogEntry, OrderRoll } from "./types";

type Attack = Extract<LogEntry, { type: "attacked" }>;

/**
 * The dice of one attack, thrown in 3D when this mounts: give the component the `seq` as key. What
 * they did (hits, who fell) must wait for `flying`.
 */
export function useAttackDice(attack: Attack | null) {
  const { trayRef, flying } = useDiceThrow<HTMLParagraphElement>({
    rollKey: attack?.seq ?? null,
    dice: attack?.dice.map((die, slot) => ({ slot, face: String(die) })) ?? [],
    skin: DICE_SKIN,
    onMount: true,
  });
  const shot = attack !== null && isWeapon(attack.weapon) && WEAPONS[attack.weapon].range > 0;
  const mark = (die: number): string => {
    if (!attack || flying) return "";
    if (die >= attack.hits) return "ring-[0.08em] ring-pop-lime";
    return shot && die === 1 && attack.friendly.length > 0
      ? "ring-[0.08em] ring-rose-500"
      : "opacity-40";
  };
  const tray = (className: string) => (
    <p
      ref={trayRef}
      className={cn("flex flex-wrap justify-center gap-[0.25em] leading-none", className)}
    >
      {attack?.dice.map((die, i) => (
        <StillDie
          key={i}
          skin={DICE_SKIN}
          face={die}
          slot={i}
          hidden={flying}
          className={cn("rounded-[0.16em]", mark(die))}
        />
      ))}
    </p>
  );
  return { tray, flying };
}

/** How many dice were rolled for the order, by everybody. */
const rolledCount = (order: OrderRoll): number =>
  order.rolls.reduce((sum, r) => sum + r.dice.length, 0);

/** True while some die of the order is still in the air: who won and who tied must wait. */
export function useOrderRolling(order: OrderRoll): boolean {
  const total = rolledCount(order);
  const [landed, setLanded] = useState(total);
  useEffect(() => {
    const timer = setTimeout(() => setLanded(total), DICE_THROW_MS);
    return () => clearTimeout(timer);
  }, [total]);
  return total > landed;
}

/** Slot of the nth die of a player: `rolls` never changes its order, the rows on the TV do. */
const orderSlot = (player: number, n: number): number => player * 100 + n;

/** The dice for the order on the TV: whoever rolls, the new dice fly to the row of who rolled. */
export function useOrderDice(order: OrderRoll) {
  const total = rolledCount(order);
  const counts = order.rolls.map((r) => r.dice.length);
  const [last, setLast] = useState<{
    total: number;
    counts: number[];
    dice: { slot: number; face: string }[];
  }>({
    total,
    counts,
    dice: [],
  });
  // Kept with the throw, so that a later view doesn't change which dice are the new ones.
  if (total !== last.total) {
    const dice = order.rolls.flatMap((r, player) =>
      r.dice.flatMap((die, n) =>
        n >= (last.counts[player] ?? 0) ? [{ slot: orderSlot(player, n), face: String(die) }] : [],
      ),
    );
    setLast({ total, counts, dice });
  }
  const { trayRef, flying } = useDiceThrow<HTMLUListElement>({
    rollKey: last.total || null,
    dice: last.dice,
    skin: DICE_SKIN,
  });
  const die = (playerId: string, n: number, className: string) => {
    const player = order.rolls.findIndex((r) => r.playerId === playerId);
    const slot = orderSlot(player, n);
    return (
      <StillDie
        key={n}
        skin={DICE_SKIN}
        face={order.rolls[player]?.dice[n] ?? 1}
        slot={slot}
        hidden={flying && last.dice.some((d) => d.slot === slot)}
        className={className}
      />
    );
  };
  return { trayRef, die };
}

/** Only my dice, on the phone. The others' throws don't interrupt mine. */
export function MyOrderDice({ dice, className }: { dice: readonly number[]; className: string }) {
  const newest = dice.length - 1;
  const { trayRef, flying } = useDiceThrow<HTMLParagraphElement>({
    rollKey: dice.length || null,
    dice: dice.slice(-1).map((die) => ({ slot: newest, face: String(die) })),
    skin: DICE_SKIN,
  });
  if (dice.length === 0) return null;
  return (
    <p ref={trayRef} className={cn("flex justify-center gap-[0.15em] leading-none", className)}>
      {dice.map((die, n) =>
        n < newest - 2 ? null : (
          <StillDie
            key={n}
            skin={DICE_SKIN}
            face={die}
            slot={n}
            hidden={flying && n === newest}
            className={n === newest ? "" : "opacity-40"}
          />
        ),
      )}
    </p>
  );
}
