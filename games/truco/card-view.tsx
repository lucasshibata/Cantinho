import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { Card, Suit } from "./types";

/** Pixel drawings of the suits ("#" = filled). */
const PIXELS: Record<Suit, readonly string[]> = {
  diamonds: ["....#....", "...###...", "..#####..", ".#######.", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  spades: ["....#....", "...###...", "..#####..", ".#######.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
  hearts: [".##...##.", "####.####", "#########", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  clubs: ["...###...", "..#####..", "..#####..", ".#.###.#.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
};

export const SUIT_NAME: Record<Suit, string> = {
  diamonds: "ouros",
  spades: "espadas",
  hearts: "copas",
  clubs: "paus",
};

const RED = "#c8202f";
const BLACK = "#1d1a2b";

export function suitColor(suit: Suit): string {
  return suit === "diamonds" || suit === "hearts" ? RED : BLACK;
}

export function cardName(card: Card): string {
  return `${card.rank} de ${SUIT_NAME[card.suit]}`;
}

export function SuitIcon({ suit, className, style }: { suit: Suit; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden className={className} style={{ fill: suitColor(suit), ...style }}>
      {PIXELS[suit].flatMap((row, y) =>
        [...row].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} /> : null)),
      )}
    </svg>
  );
}

/**
 * One card, all measured in `cqw` of itself: `width` is the only size (height 1.4x).
 * `card` null = the back. `manilha` (1 to 4) adds the golden border.
 */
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
    <span
      role="img"
      aria-label={card ? cardName(card) : "Carta virada"}
      className={cn("relative block shrink-0 select-none", className)}
      style={{ width, aspectRatio: "5 / 7", containerType: "inline-size", ...style }}
    >
      {card ? (
        <span
          className="absolute inset-0 block overflow-hidden"
          style={{
            background: "#fff4d8",
            borderRadius: "8cqw",
            border: `5cqw solid ${manilha ? "#f2b01e" : "#1d1a2b"}`,
            boxShadow: manilha ? "0 0 0 2cqw #1d1a2b" : undefined,
            color: suitColor(card.suit),
          }}
        >
          <span className="absolute block leading-none" style={{ left: "7cqw", top: "3cqw", fontSize: "46cqw" }}>
            {card.rank}
          </span>
          <SuitIcon suit={card.suit} className="absolute" style={{ right: "7cqw", top: "9cqw", width: "24cqw" }} />
          <SuitIcon suit={card.suit} className="absolute" style={{ left: "50%", bottom: "9cqw", width: "56cqw", transform: "translateX(-50%)" }} />
        </span>
      ) : (
        <span
          className="absolute inset-0 grid place-items-center overflow-hidden"
          style={{ background: "#1f6b46", borderRadius: "8cqw", border: "5cqw solid #1d1a2b" }}
        >
          <span
            className="grid place-items-center"
            style={{ width: "72cqw", height: "112cqw", border: "4cqw solid #fff4d8", borderRadius: "4cqw", background: "#174f35" }}
          >
            <SuitIcon suit="clubs" style={{ width: "42cqw", fill: "#f2b01e" }} />
          </span>
        </span>
      )}
    </span>
  );
}
