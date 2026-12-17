"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { CardView, cardLabel } from "./card-view";
import type { Card, PlayOption } from "./types";

/** Option whose cards are exactly the selection (order-free). */
export function matchingOption(options: PlayOption[], selected: string[]): PlayOption | null {
  if (selected.length === 0) return null;
  return (
    options.find(
      (o) => o.cardIds.length === selected.length && selected.every((id) => o.cardIds.includes(id)),
    ) ?? null
  );
}

/** True when the card cannot be part of any option that also contains the current selection. */
function isDimmed(card: Card, options: PlayOption[], selected: string[], active: boolean): boolean {
  if (!active || selected.includes(card.id)) return false;
  return !options.some(
    (o) => o.cardIds.includes(card.id) && selected.every((id) => o.cardIds.includes(id)),
  );
}

export function Hand({
  hand,
  options,
  selected,
  active,
  onToggle,
}: {
  hand: Card[];
  options: PlayOption[];
  selected: string[];
  /** Dimming/selecting is only meaningful while a play is expected. */
  active: boolean;
  onToggle: (id: string) => void;
}) {
  if (hand.length === 0) {
    return <p className="py-6 text-center text-lg font-bold text-white/85">Sua mão está vazia.</p>;
  }
  return (
    <div
      // `@container`: the fan in controller.tsx measures this box to squeeze the cards in.
      className="@container touch-manipulation overflow-hidden px-2 pb-2 pt-4"
      style={{ "--n": hand.length } as CSSProperties}
      aria-label="Sua mão"
    >
      {/* Landscape: cards overlap like a fan (`.dob-fan`, overlap relative to --dob-card in
          controller.tsx), so a full hand fits without scrolling. */}
      <div className="dob-fan mx-auto flex w-max max-w-full">
        {hand.map((card) => {
          const isSel = selected.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onToggle(card.id)}
              aria-pressed={isSel}
              aria-label={cardLabel(card)}
              className={cn(
                "relative touch-manipulation rounded-2xl p-0.5 transition-transform focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                isSel && "z-10 -translate-y-3",
              )}
            >
              <CardView
                card={card}
                size="fluid"
                selected={isSel}
                dimmed={isDimmed(card, options, selected, active)}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
