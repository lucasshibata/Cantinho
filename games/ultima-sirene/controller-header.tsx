"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { characterName, mySurvivor } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { EVENTS } from "./constants";
import { atPlace } from "./host-logic";
import { LEVEL_CLASS } from "./theme";

/** The status line: health, energy, level, who and where. Always on screen during the match. */
export function Header({
  view,
  me,
  onAbility,
  end,
}: PanelProps & {
  onAbility(): void;
  /** "Encerrar turno", on the player's turn. */
  end?: ReactNode;
}) {
  const mine = mySurvivor(view, me.id);
  return (
    <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-ink/85 pl-2 text-2xl leading-none tabular-nums landscape:flex-nowrap">
      {mine && (
        <>
          <span aria-label={`Vida ${mine.health} de ${mine.maxHealth}`} className="text-rose-400">
            <Icon name="heart" /> {mine.health}/{mine.maxHealth}
          </span>
          <span aria-label={`Energia ${mine.energy}`} className="text-pop-cyan">
            <Icon name="zap" /> {mine.energy}
          </span>
          <span
            className={cn("shrink-0 rounded-lg px-2 py-1 text-base", LEVEL_CLASS[mine.level - 1])}
          >
            Nível {mine.level}
            {mine.nextLevelXp !== null && ` · ${mine.xp}/${mine.nextLevelXp}`}
          </span>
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
          className="flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-ink-3 text-2xl ring-2 ring-white/30"
        >
          <Icon name="star" />
        </button>
      )}
      {end && <div className="shrink-0">{end}</div>}
    </header>
  );
}
