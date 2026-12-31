import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { Card, Rank, Suit } from "./types";

/*
 * Cards drawn in code: pixel suits, flat colors. Four colors, so the suit is never told apart
 * only by a small shape: spades black, hearts red, diamonds blue, clubs green.
 */

const PIXELS: Record<Suit, readonly string[]> = {
  s: ["....#....", "...###...", "..#####..", ".#######.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
  h: [".##...##.", "####.####", "#########", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  d: ["....#....", "...###...", "..#####..", ".#######.", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  c: ["...###...", "..#####..", "..#####..", ".#.###.#.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
};

export const SUIT_COLOR: Record<Suit, string> = { s: "#16121f", h: "#c8102e", d: "#1553c4", c: "#0f7a3d" };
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
  return (
    <svg viewBox="0 0 9 9" aria-hidden shapeRendering="crispEdges" fill="currentColor" className={cn("inline-block size-[1em]", className)}>
      {PIXELS[suit].flatMap((row, y) => [...row].map((cell, x) => (cell === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)))}
    </svg>
  );
}

/**
 * One card. `width` is its only size (any CSS length); everything inside follows it.
 * `card` null = face down. `highlight`: one of the 5 winning cards. `dim`: not one of them.
 */
export function CardView({
  card,
  width,
  highlight = false,
  dim = false,
  highSuit = false,
  className,
  style,
}: {
  card: Card | null;
  width: string;
  highlight?: boolean;
  dim?: boolean;
  /** Suit right below the rank, for cards whose lower part is covered (TV seats). */
  highSuit?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const box = cn("relative block shrink-0 [container-type:size]", dim && "brightness-50", className);
  const size: CSSProperties = { width, aspectRatio: "5 / 7", ...style };
  if (!card) {
    return (
      <span className={box} style={size} role="img" aria-label="Carta fechada">
        <span className="absolute inset-0 rounded-[8cqw] border-[3cqw] border-ink bg-white p-[5cqw]">
          <span className="grid size-full place-items-center rounded-[4cqw] bg-[#7a1f3d] text-[52cqw] text-pop-yellow">
            <SuitIcon suit="s" />
          </span>
        </span>
      </span>
    );
  }
  const suit = suitOf(card);
  return (
    <span className={box} style={size} role="img" aria-label={cardLabel(card)}>
      <span
        className={cn("absolute inset-0 rounded-[8cqw] border-[3cqw] bg-white", highlight ? "border-pop-yellow outline-[4cqw] outline-pop-yellow" : "border-ink")}
        style={{ color: SUIT_COLOR[suit] }}
      >
        <span className="absolute left-[7cqw] top-[2cqw] text-[58cqw] leading-none tracking-[-0.06em]">{rankLabel(rankOf(card))}</span>
        <SuitIcon suit={suit} className={cn("absolute right-[8cqw]", highSuit ? "top-[52cqw] size-[40cqw]" : "bottom-[8cqw] size-[46cqw]")} />
      </span>
    </span>
  );
}
