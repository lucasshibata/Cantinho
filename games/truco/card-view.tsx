import { PlayingCard, SuitShape, suitColor } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { Card, Suit } from "./types";

/* The cards are shared with Poker (`packages/ui/src/cards`); here in the two traditional colors. */

export const SUIT_NAME: Record<Suit, string> = {
  diamonds: "ouros",
  spades: "espadas",
  hearts: "copas",
  clubs: "paus",
};

export function cardName(card: Card): string {
  return `${card.rank} de ${SUIT_NAME[card.suit]}`;
}

export function SuitIcon({ suit, className, style }: { suit: Suit; className?: string; style?: CSSProperties }) {
  return <SuitShape suit={suit} className={className} style={{ color: suitColor(suit), ...style }} />;
}

/** One card: `width` is its only size. `card` null = the back. `manilha` (1 to 4) makes it golden. */
export function CardView({
  card,
  width,
  manilha = null,
  className,
  style,
}: {
  card: Card | null;
  width: string;
  manilha?: number | null;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <PlayingCard
      face={card}
      back="truco"
      width={width}
      label={card ? cardName(card) : "Carta virada"}
      gold={manilha !== null}
      className={className}
      style={style}
    />
  );
}
