import type { CSSProperties } from "react";
import { cn } from "@party-games/ui";
import { SYMBOLS } from "./deck";
import type { CardData } from "./types";

/** Deterministic pseudo-random in [0, 1) from two integers, so a card always looks the same. */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface SymbolSlot {
  symbol: number;
  /** Position of the symbol center, in % of the card side. */
  x: number;
  y: number;
  /** Symbol box size in % of the card side. */
  size: number;
  rotate: number;
}

/**
 * Lays the symbols of a card out: one in the middle and the rest on a ring.
 * Which symbol sits where, plus size and rotation, vary per card like on a real deck.
 */
export function layoutCard(card: CardData): SymbolSlot[] {
  const symbols = [...card.symbols];
  const middleIndex = Math.floor(hash(card.id, 99) * symbols.length);
  const [middle] = symbols.splice(middleIndex, 1);
  const ring = symbols;
  const offset = hash(card.id, 98) * Math.PI * 2;
  const slots: SymbolSlot[] = [];
  const make = (symbol: number, x: number, y: number, base: number): SymbolSlot => ({
    symbol,
    x,
    y,
    size: base * (0.85 + hash(card.id, symbol) * 0.3),
    rotate: (hash(symbol, card.id) - 0.5) * 80,
  });
  if (middle !== undefined) slots.push(make(middle, 50, 50, 30));
  ring.forEach((symbol, i) => {
    const angle = offset + (i / ring.length) * Math.PI * 2;
    slots.push(make(symbol, 50 + Math.cos(angle) * 31, 50 + Math.sin(angle) * 31, 27));
  });
  return slots;
}

export interface CardViewProps {
  card: CardData | null;
  /** Makes each symbol a button (own card on the phone). */
  onPick?: (symbol: number) => void;
  disabled?: boolean;
  /** Symbol to highlight (the one just matched). */
  highlight?: number | null;
  className?: string;
  style?: CSSProperties;
  label: string;
}

/**
 * A round card. Symbols are sized in `cqw` (relative to the card), so the same component
 * works from a phone thumbnail to the full TV. The parent only needs to give it a width.
 */
export function CardView({
  card,
  onPick,
  disabled,
  highlight,
  className,
  style,
  label,
}: CardViewProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "relative aspect-square rounded-full bg-white shadow-[0_8px_0_0_rgb(0_0_0/0.35)] ring-[0.5cqw] ring-white/80 [container-type:inline-size]",
        className,
      )}
      style={style}
    >
      {card &&
        layoutCard(card).map((slot) => {
          const info = SYMBOLS[slot.symbol];
          if (!info) return null;
          const box: CSSProperties = {
            left: `${slot.x - slot.size / 2}%`,
            top: `${slot.y - slot.size / 2}%`,
            width: `${slot.size}%`,
            height: `${slot.size}%`,
            fontSize: `${slot.size * 0.72}cqw`,
            transform: `rotate(${slot.rotate}deg)`,
          };
          const content = (
            <span aria-hidden className="leading-none">
              {info.emoji}
            </span>
          );
          const common = "absolute flex items-center justify-center rounded-full leading-none";
          return onPick ? (
            <button
              key={slot.symbol}
              type="button"
              aria-label={info.name}
              disabled={disabled}
              onPointerDown={(e) => {
                e.preventDefault();
                onPick(slot.symbol);
              }}
              className={cn(common, "controls active:scale-90 active:bg-black/10")}
              style={box}
            >
              {content}
            </button>
          ) : (
            <span
              key={slot.symbol}
              role="img"
              aria-label={info.name}
              className={cn(
                common,
                highlight === slot.symbol && "bg-pop-yellow/70 ring-[0.8cqw] ring-pop-pink",
              )}
              style={box}
            >
              {content}
            </span>
          );
        })}
    </div>
  );
}
