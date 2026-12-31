"use client";

import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { characterName, mySurvivor } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { DANGERS, EVENTS } from "./constants";
import { ActionIcon, SurvivorFace } from "./glyphs";
import { atPlace } from "./host-logic";
import { DANGER_CLASS } from "./theme";

/** The status line: health, energy, level, who and where. Always on screen during the match. */
export function Header({
  view,
  me,
  onAbility,
  onLevels,
  end,
}: PanelProps & {
  onAbility(): void;
  onLevels(): void;
  /** "Encerrar turno", on the player's turn. */
  end?: ReactNode;
}) {
  const mine = mySurvivor(view, me.id);
  return (
    <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-ink/85 pl-2 text-2xl leading-none tabular-nums landscape:flex-nowrap">
      {mine && (
        <>
          <span aria-label={`Vida ${mine.health} de ${mine.maxHealth}`} className="text-rose-400">
            <ActionIcon id="health" /> {mine.health}/{mine.maxHealth}
          </span>
          <span aria-label={`Energia ${mine.energy}`} className="text-pop-cyan">
            <ActionIcon id="energy" /> {mine.energy}
          </span>
          <button
            type="button"
            aria-label={`Nível ${mine.level}: ver o que os níveis dão`}
            onClick={onLevels}
            className="flex min-h-11 shrink-0 touch-manipulation items-center"
          >
            <span className={cn("rounded-lg px-2 py-1 text-base", DANGER_CLASS[mine.danger - 1])}>
              Nível {mine.level}
              {mine.nextDanger !== null && (
                <span className="hidden min-[700px]:inline">
                  {` · ${DANGERS[mine.danger]?.name.toLowerCase()} no ${mine.nextDanger}`}
                </span>
              )}
            </span>
          </button>
        </>
      )}
      <span className="min-w-0 flex-1 truncate text-base">
        {mine && `${characterName(mine)} ${atPlace(mine.place)}`}
        {view.event && <span className="text-pop-yellow"> · {EVENTS[view.event.id].name}</span>}
      </span>
      {mine && (
        <button
          type="button"
          aria-label="Sua habilidade"
          onClick={onAbility}
          className="flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-xl overflow-hidden bg-ink-3 ring-2 ring-white/60"
        >
          <SurvivorFace id={mine.character} className="size-full rounded-xl" />
        </button>
      )}
      {end && <div className="shrink-0">{end}</div>}
    </header>
  );
}
