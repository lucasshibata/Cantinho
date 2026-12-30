"use client";

import { cn } from "@party-games/ui";
import { ItemCard } from "./cards";
import { itemName } from "./controller-logic";
import type { Item } from "./types";

/**
 * Lying down the hand is a row of thumbnails (56px tall at most, less on a very low screen), so the
 * actions keep the room; upright there is space for more.
 */
const HAND_CARD =
  "[--hand-card:3.25rem] landscape:[--hand-card:min(2.5rem,max(1.75rem,calc((100dvh_-_242px)*5/7)))]";

export function CardButton({
  item,
  width,
  onClick,
}: {
  item: Item;
  width: string;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      aria-label={itemName(item)}
      onClick={onClick}
      className="block shrink-0 touch-manipulation select-none rounded-lg active:brightness-75"
    >
      <ItemCard kind={item.kind} charges={item.charges} width={width} />
    </button>
  );
}

/** The inventory as cards in the hand. */
export function Hand({ items, onOpen }: { items: readonly Item[]; onOpen(id: number): void }) {
  if (items.length === 0)
    return (
      <p className="shrink-0 self-center rounded-lg bg-ink/85 px-2 text-base leading-snug">
        Sem itens: vasculhe prédios e carros
      </p>
    );
  return (
    <ul aria-label="Suas cartas" className={cn("flex shrink-0 justify-center gap-1", HAND_CARD)}>
      {items.map((item) => (
        <li key={item.id}>
          <CardButton item={item} width="var(--hand-card)" onClick={() => onOpen(item.id)} />
        </li>
      ))}
    </ul>
  );
}
