"use client";

import { Icon, cn } from "@party-games/ui";
import { INVENTORY_SLOTS } from "./constants";
import { atPlace } from "./host-logic";
import { characterName, itemName, mySurvivor } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Clock } from "./controller-ui";
import { ItemGlyph } from "./glyphs";

/** Health, energy, place, clock and the inventory: always on screen during the match. */
export function Header({ view, me, onItem }: PanelProps & { onItem(id: number): void }) {
  const mine = mySurvivor(view, me.id);
  const slots = mine ? Math.max(INVENTORY_SLOTS, mine.items.length) : 0;
  return (
    <header className="flex shrink-0 flex-col gap-1 rounded-2xl bg-ink-2 p-2 ring-2 ring-white/20">
      <div className="flex items-center gap-2 text-2xl leading-none tabular-nums">
        {mine && (
          <>
            <span aria-label={`Vida ${mine.health} de ${mine.maxHealth}`} className="text-rose-400">
              <Icon name="heart" /> {mine.health}/{mine.maxHealth}
            </span>
            <span aria-label={`Energia ${mine.energy}`} className="text-pop-cyan">
              <Icon name="zap" /> {mine.energy}
            </span>
          </>
        )}
        <span
          role="group"
          aria-label={`Rodada ${view.round} de ${view.rounds}`}
          className="min-w-0 flex-1 whitespace-nowrap text-right text-base text-white/70"
        >
          <span className="max-[379px]:hidden">Rodada </span>
          {view.round}/{view.rounds}
        </span>
        <Clock remainingMs={view.remainingMs} stepSeq={view.stepSeq} />
      </div>
      {mine && (
        <p className="truncate text-lg leading-tight">
          <span className="text-white/70">{characterName(mine)} </span>
          {atPlace(mine.place)}
        </p>
      )}
      {mine && (
        <ul
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: slots }, (_, i) => {
            const item = mine.items[i];
            return (
              <li key={item?.id ?? `empty-${i}`}>
                <button
                  type="button"
                  disabled={!item}
                  aria-label={item ? itemName(item) : "Espaço vazio"}
                  onClick={() => item && onItem(item.id)}
                  className={cn(
                    "relative flex h-12 [@media(max-height:640px)]:h-10 w-full touch-manipulation items-center justify-center rounded-xl text-2xl",
                    item ? "bg-ink-3 ring-2 ring-white/30" : "bg-ink ring-1 ring-white/15",
                  )}
                >
                  {item && (
                    <ItemGlyph
                      kind={item.kind}
                      className="size-9 [@media(max-height:640px)]:size-8"
                    />
                  )}
                  {item && item.charges !== null && (
                    <span className="absolute -bottom-0.5 -right-0.5 rounded-md bg-pop-yellow px-1 text-base leading-none text-ink">
                      {item.charges}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </header>
  );
}
