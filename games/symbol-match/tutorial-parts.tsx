"use client";

import { Actor, CAST, CastFace, cn, type CastId } from "@party-games/ui";
import { CARD_BACK_ART, FRAME_ART, symbolArt } from "./art";
import { CardView, layoutCard } from "./card-view";
import { SYMBOLS } from "./deck";
import { cardData } from "./rules";

/* Pieces of the tutorial: real cards of the deck, the felt table and the piles. */

/** The only symbol two cards of the deck have in common. */
export function sharedSymbol(a: number, b: number): number {
  const other = cardData(b).symbols;
  return cardData(a).symbols.find((symbol) => other.includes(symbol)) ?? 0;
}

/** Where a symbol sits on a card, in % of the card side. */
export function symbolSpot(card: number, symbol: number) {
  return layoutCard(cardData(card)).find((slot) => slot.symbol === symbol) ?? { x: 50, y: 50, size: 25 };
}

export function symbolName(symbol: number): string {
  return SYMBOLS[symbol]?.name ?? "";
}

export function SymbolPicture({ symbol, width }: { symbol: number; width: number }) {
  return (
    <img
      src={symbolArt(SYMBOLS[symbol]?.art ?? "")}
      alt=""
      draggable={false}
      className="block"
      style={{ width: `${width}cqw` }}
    />
  );
}

/** A real card, `width` in cqw of the screen it is in. `ring` circles one of its symbols. */
export function DeckCard({
  id,
  width,
  ring,
  ringTone = "yellow",
}: {
  id: number;
  width: number;
  /** Symbol to circle; omit for none. */
  ring?: number;
  ringTone?: "yellow" | "red";
}) {
  return (
    <div className="relative" style={{ width: `${width}cqw` }}>
      <CardView card={cardData(id)} label="Carta" className="w-full" />
      {layoutCard(cardData(id)).map((slot) => {
        const size = slot.size * 1.2;
        return (
          <span
            key={slot.symbol}
            className={cn(
              // Only the outline: a filled circle would wash out the drawing it points at.
              "absolute rounded-full transition-all duration-300",
              slot.symbol === ring ? "scale-100 opacity-100" : "scale-150 opacity-0",
            )}
            style={{
              left: `${slot.x - size / 2}%`,
              top: `${slot.y - size / 2}%`,
              width: `${size}%`,
              height: `${size}%`,
              border: `${width * 0.032}cqw solid ${ringTone === "red" ? "#e11d48" : "#f59e0b"}`,
            }}
          />
        );
      })}
    </div>
  );
}

/** The green felt table of the game, `width` x `height` in cqw. */
export function Felt({ width, height }: { width: number; height: number }) {
  return (
    <div
      style={{
        width: `${width}cqw`,
        height: `${height}cqw`,
        borderStyle: "solid",
        borderColor: "transparent",
        borderWidth: "3cqw",
        borderImage: `url("${FRAME_ART.table}") 68 fill / 3cqw stretch`,
      }}
    />
  );
}

/** A face-down pile with the number of cards left. */
export function Pile({ count, color, width }: { count: number; color: string; width: number }) {
  return (
    <div className="relative" style={{ width: `${width}cqw`, height: `${width}cqw` }}>
      {count === 0 ? (
        <div className="absolute inset-0 rounded-full border-[0.4cqw] border-dashed border-white/50" />
      ) : (
        Array.from({ length: Math.min(count, 4) }, (_, i) => (
          <div
            key={i}
            className="absolute inset-0 rounded-full bg-contain bg-center bg-no-repeat"
            style={{
              backgroundImage: `url("${CARD_BACK_ART}")`,
              boxShadow: `0 0 0 0.3cqw ${color}`,
              transform: `translateY(${-i * width * 0.05}cqw)`,
            }}
          />
        ))
      )}
      <span
        className="absolute inset-0 grid place-items-center font-black tabular-nums"
        style={{
          fontSize: `${width * 0.45}cqw`,
          transform: `translateY(${-(Math.max(0, Math.min(count, 4) - 1) * width) * 0.05}cqw)`,
          textShadow: "0 0.1em 0.2em #000",
        }}
      >
        {count}
      </span>
    </div>
  );
}

/** Face and name of a pretend player, placed on the stage. */
export function Owner({ who, x, y }: { who: CastId; x: number; y: number }) {
  return (
    <Actor x={x} y={y} z={5}>
      <div className="flex items-center gap-[0.4em] rounded-full bg-ink/90 py-[0.2em] pl-[0.2em] pr-[0.9em]">
        <CastFace who={who} size={4.5} />
        <span className="text-[1.5em] font-black">{CAST[who].name}</span>
      </div>
    </Actor>
  );
}
