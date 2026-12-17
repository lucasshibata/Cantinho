"use client";

import { Icon } from "@party-games/ui";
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
  rollingIndexes,
  preview,
}: {
  dice: Die[];
  rollsUsed: number;
  rollsMax: number;
  rollingIndexes: ReadonlySet<number>;
  preview: DicePreview | null;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl bg-ink-2/85 p-4">
      <div className="flex flex-wrap items-center justify-center gap-[calc(var(--die)*0.2)]">
        {dice.map((d, i) => (
          <DieView key={i} face={d.face} marked={d.reroll} rolling={rollingIndexes.has(i)} />
        ))}
      </div>
      {dice.some((d) => d.reroll) && (
        <p className="inline-flex items-center gap-2 text-xl font-black text-sky-300">
          <Icon name="reroll" /> Os dados marcados vão ser trocados
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-4 text-2xl font-black text-white">
        <span className="inline-flex items-center gap-2 rounded-full bg-ink-3/90 px-4 py-1">
          <Icon name="dice" /> Rolagem {Math.min(rollsUsed, rollsMax)}/{rollsMax}
        </span>
        {preview && rollsUsed > 0 && (
          <span className="rounded-full bg-amber-300 px-4 py-1 text-ink" role="status">
            {previewText(preview)}
          </span>
        )}
      </div>
    </div>
  );
}
