"use client";

import { cn } from "@party-games/ui";
import { ItemCard } from "./cards";
import { INVENTORY_SLOTS } from "./constants";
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

/** The inventory as cards in the hand, always with every slot: the empty ones are outlines. */
export function Hand({ items, onOpen }: { items: readonly Item[]; onOpen(id: number): void }) {
  const empty = Math.max(0, INVENTORY_SLOTS - items.length);
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col items-center justify-center gap-1 landscape:flex-row landscape:gap-2",
        HAND_CARD,
      )}
    >
      <p className="shrink-0 rounded-lg bg-ink/85 px-2 text-center text-base leading-tight">
        Mochila{" "}
        <span className={cn("tabular-nums landscape:block", empty === 0 && "text-pop-yellow")}>
          {items.length}/{INVENTORY_SLOTS}
        </span>
      </p>
      <ul aria-label="Suas cartas" className="flex justify-center gap-1">
        {items.map((item) => (
          <li key={item.id}>
            <CardButton item={item} width="var(--hand-card)" onClick={() => onOpen(item.id)} />
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) => (
          <li
            key={`empty-${i}`}
            aria-label="Espaço vazio"
            className="aspect-[5/7] w-[var(--hand-card)] rounded-lg border-2 border-dashed border-white/40 bg-ink/50"
          />
        ))}
      </ul>
    </div>
  );
}
