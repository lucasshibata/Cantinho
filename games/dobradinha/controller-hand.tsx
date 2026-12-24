"use client";

import { cn } from "@party-games/ui";
import { useRef, useState } from "react";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { CardView, cardLabel } from "./card-view";
import { cardIndexAt, isDimmed } from "./controller-select";
import type { Card, PlayOption } from "./types";

/** Finger travel that turns a tap into a slide over the cards. */
const SLIDE_PX = 8;

/**
 * The hand fan. Sliding a finger lifts the card under it (only a look: it stays up after the finger
 * leaves, easier to hit); a tap selects a card and locks it up.
 */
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
  /** Dimming is only meaningful while a play is expected. */
  active: boolean;
  onToggle: (id: string) => void;
}) {
  const [liftedId, setLiftedId] = useState<string | null>(null);
  const fan = useRef<HTMLDivElement>(null);
  const press = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const slid = useRef(false);

  /** By the resting place of the cards (offsetLeft ignores the lift), so lifting never changes it. */
  const cardAt = (clientX: number): Card | undefined => {
    const box = fan.current;
    if (!box) return undefined;
    const lefts = Array.from(box.children, (c) => (c as HTMLElement).offsetLeft);
    return hand[cardIndexAt(lefts, clientX - box.getBoundingClientRect().left)];
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    press.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
    slid.current = false;
  };

  // Nothing moves before the finger really slides: a tap must land on the card the player saw.
  const onPointerMove = (e: PointerEvent) => {
    const start = press.current;
    if (!start || start.pointerId !== e.pointerId) return;
    if (!slid.current) {
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < SLIDE_PX) return;
      slid.current = true;
      fan.current?.setPointerCapture(e.pointerId);
    }
    setLiftedId(cardAt(e.clientX)?.id ?? null);
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (press.current?.pointerId === e.pointerId) press.current = null;
  };

  const onClick = (e: MouseEvent) => {
    // detail 0 = keyboard or screen reader. The click that ends a slide selects nothing.
    if (slid.current && e.detail !== 0) return;
    const button = (e.target as HTMLElement).closest<HTMLElement>("[data-card]");
    const id = button?.dataset.card ?? cardAt(e.clientX)?.id;
    if (!id) return;
    setLiftedId(null);
    onToggle(id);
  };

  if (hand.length === 0) {
    return <p className="py-6 text-center text-lg font-bold text-white/85">Sua mão está vazia.</p>;
  }
  // Lying down nothing scrolls here, so the finger is all ours; in portrait it may scroll the page.
  const touch = "touch-pan-y landscape:touch-none";
  return (
    <div
      // `@container`: the fan in controller.tsx measures this box to squeeze the cards in.
      className={cn("@container overflow-hidden px-2 pb-2", touch)}
      style={{ "--n": hand.length } as CSSProperties}
      aria-label="Sua mão"
    >
      {/* Landscape: cards overlap like a fan (`.dob-fan`, overlap relative to --dob-card in
          controller.tsx), so a full hand fits without scrolling. Top padding = room for the lift. */}
      <div
        ref={fan}
        className={cn("dob-fan relative mx-auto flex w-max max-w-full select-none pt-6", touch)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={onClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        {hand.map((card) => {
          const isSel = selected.includes(card.id);
          const isLifted = liftedId === card.id;
          return (
            <button
              key={card.id}
              type="button"
              data-card={card.id}
              aria-pressed={isSel}
              aria-label={cardLabel(card)}
              className={cn(
                "relative rounded-2xl p-0.5 transition-transform duration-100 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                touch,
                (isSel || isLifted) && "-translate-y-5",
                // Selected cards keep their place in the fan: in front, they would cover the next card
                // and steal its taps.
                isLifted && "z-10",
              )}
            >
              <CardView
                card={card}
                size="fluid"
                selected={isSel}
                dimmed={active && isDimmed(options, selected, card.id)}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
