"use client";

import { Icon } from "@party-games/ui";
import type { RefObject } from "react";
import { DieView } from "./die-view";
import type { DicePreview, Die } from "./types";

function previewText(p: DicePreview): string {
  const parts: string[] = [];
  if (p.fame > 0) parts.push(`+${p.fame} Fama`);
  if (p.heal > 0) parts.push(`+${p.heal} Vida`);
  if (p.energy > 0) parts.push(`+${p.energy} Energia`);
  if (p.damage > 0 && p.targetIds.length > 0)
    parts.push(`${p.damage} de dano em ${p.targetIds.length}`);
  if (p.wouldEnter) parts.push("entra no Olimpo");
  return parts.length > 0 ? parts.join(" · ") : "Nada por enquanto";
}

/** The dice of the player on turn, live, with the roll counter and the server preview. */
export function DiceTray({
  dice,
  rollsUsed,
  rollsMax,
  trayRef,
  inAir,
  preview,
}: {
  dice: Die[];
  rollsUsed: number;
  rollsMax: number;
  trayRef: RefObject<HTMLDivElement | null>;
  /** Dice whose 3D version is flying over the TV. */
  inAir: ReadonlySet<number>;
  preview: DicePreview | null;
}) {
  const marked = dice.filter((d) => d.reroll).length;
  return (
    <div className="flex flex-col items-center gap-[0.7cqw] rdl-tray relative px-[2.8cqw] pb-[2.4cqw] pt-[2.2cqw] [--frame:2.6cqw]">
      <div ref={trayRef} className="flex items-center justify-center gap-[1cqw]">
        {dice.map((d, i) => (
          <DieView key={i} face={d.face} marked={d.reroll} slot={i} hidden={inAir.has(i)} />
        ))}
      </div>
      <div className="flex items-center justify-center gap-[1cqw] whitespace-nowrap text-[1.6cqw] font-black text-white">
        <span className="inline-flex items-center gap-[0.5cqw] rounded-full bg-black/40 px-[1cqw] py-[0.2cqw]">
          <Icon name="dice" /> Rolagem {Math.min(rollsUsed, rollsMax)}/{rollsMax}
        </span>
        {inAir.size > 0 ? null : marked > 0 ? (
          <span className="inline-flex items-center gap-[0.5cqw] rounded-full bg-sky-300 px-[1cqw] py-[0.2cqw] text-ink">
            <Icon name="reroll" /> Vai trocar {marked} {marked === 1 ? "dado" : "dados"}
          </span>
        ) : (
          preview &&
          rollsUsed > 0 && (
            <span
              className="rounded-full bg-amber-300 px-[1cqw] py-[0.2cqw] text-ink"
              role="status"
            >
              {previewText(preview)}
            </span>
          )
        )}
      </div>
    </div>
  );
}
