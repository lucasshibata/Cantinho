import { PlayingCard, SuitShape, cn, suitColor, type SuitName } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { Card, Rank, Suit } from "./types";

/* The cards are shared with Truco (`packages/ui/src/cards`); here they have four colors. */

const SUIT: Record<Suit, SuitName> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
export const SUIT_NAME: Record<Suit, string> = { s: "espadas", h: "copas", d: "ouros", c: "paus" };

const RANK_NAME: Partial<Record<Rank, string>> = { T: "10", J: "valete", Q: "dama", K: "rei", A: "ás" };

export const rankOf = (card: Card): Rank => card[0] as Rank;
export const suitOf = (card: Card): Suit => card[1] as Suit;
/** Letter on the card: "10" instead of "T". */
export const rankLabel = (rank: Rank): string => (rank === "T" ? "10" : rank);

export function cardLabel(card: Card): string {
  const rank = rankOf(card);
  return `${RANK_NAME[rank] ?? rank} de ${SUIT_NAME[suitOf(card)]}`;
}

export function SuitIcon({ suit, className }: { suit: Suit; className?: string }) {
  return <SuitShape suit={SUIT[suit]} className={cn("size-[1em]", className)} style={{ color: suitColor(SUIT[suit], true) }} />;
}

/**
 * One card. `width` is its only size (any CSS length). `card` null = face down.
 * `highlight`: one of the 5 winning cards. `dim`: not one of them.
 */
export function CardView({
  card,
  width,
  highlight = false,
  dim = false,
  className,
  style,
}: {
  card: Card | null;
  width: string;
  highlight?: boolean;
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <PlayingCard
      face={card && { rank: rankLabel(rankOf(card)), suit: SUIT[suitOf(card)] }}
      back="poker"
      fourColors
      width={width}
      label={card ? cardLabel(card) : "Carta fechada"}
      gold={card !== null && highlight}
      dim={dim}
      className={className}
      style={style}
    />
  );
}
