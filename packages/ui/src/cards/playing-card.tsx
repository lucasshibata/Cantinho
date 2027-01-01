import type { CSSProperties } from "react";
import { cn } from "../cn";
import { SUIT_PATHS, type SuitName } from "./suits";

/*
 * Playing cards shared by Poker and Truco. The art is in `apps/web/public/baralho/`; rank and suit
 * are drawn by the code, so a card can always be read, even before its pictures arrive.
 */

const url = (name: string) => `/baralho/${name}.webp`;

export type CardBack = "poker" | "truco";
type FaceRank = "J" | "Q" | "K";

const SUIT_FILE: Readonly<Record<SuitName, string>> = { spades: "espadas", hearts: "copas", diamonds: "ouros", clubs: "paus" };
const FACE_FILE: Readonly<Record<FaceRank, string>> = { J: "valete", Q: "dama", K: "rei" };
const BLACK = "#1d1a2b";
const RED = "#c8202f";
const PAPER = "#fff4d8";
const BACK_COLOR: Readonly<Record<CardBack, string>> = { poker: "#1c2f55", truco: "#17653f" };

const isFace = (rank: string): rank is FaceRank => rank in FACE_FILE;

/** `fourColors`: blue diamonds and green clubs, so that suits are never told apart only by shape. */
export function suitColor(suit: SuitName, fourColors = false): string {
  if (fourColors && suit === "diamonds") return "#1553c4";
  if (fourColors && suit === "clubs") return "#0f7a3d";
  return suit === "hearts" || suit === "diamonds" ? RED : BLACK;
}

const aceArt = (suit: SuitName, fourColors: boolean): string => {
  const tint = fourColors && suit === "diamonds" ? "-azul" : fourColors && suit === "clubs" ? "-verde" : "";
  return url(`as-${SUIT_FILE[suit]}${tint}`);
};
const faceArt = (rank: FaceRank, suit: SuitName): string => url(`${FACE_FILE[rank]}-${SUIT_FILE[suit]}`);
const backArt = (back: CardBack): string => url(`verso-${back}`);
const GOLD = url("carta-ouro");

const SUITS = Object.keys(SUIT_FILE) as SuitName[];
/** Pictures of the cards of a game, to load when it opens. */
export const cardArt = (back: CardBack, fourColors: boolean): string[] => [
  backArt(back),
  GOLD,
  ...SUITS.map((suit) => aceArt(suit, fourColors)),
  ...(["J", "Q", "K"] as const).flatMap((rank) => SUITS.map((suit) => faceArt(rank, suit))),
];

export function SuitShape({ suit, className, style }: { suit: SuitName; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden fill="currentColor" className={cn("inline-block", className)} style={style}>
      <path d={SUIT_PATHS[suit]} />
    </svg>
  );
}

/** Rank with the suit under it, in the corner. */
function Corner({ rank, suit, big = false }: { rank: string; suit: SuitName; big?: boolean }) {
  return (
    <span className="absolute left-[6cqw] top-[4cqw] flex flex-col items-center">
      <span className={cn("leading-[0.86]", big ? "text-[54cqw]" : "text-[44cqw]", rank.length > 1 && "tracking-[-0.08em]")}>{rank}</span>
      <SuitShape suit={suit} className="size-[23cqw]" />
    </span>
  );
}

/** Half of a court card; the other half is the same one, upside down. */
function CourtHalf({ rank, suit, flipped = false }: { rank: FaceRank; suit: SuitName; flipped?: boolean }) {
  return (
    <span className={cn("absolute inset-x-0 block h-1/2 overflow-hidden", flipped ? "bottom-0 rotate-180" : "top-0")}>
      <img src={faceArt(rank, suit)} alt="" draggable={false} className="absolute bottom-0 right-[4cqw] w-[62cqw] max-w-none" />
      <Corner rank={rank} suit={suit} />
    </span>
  );
}

/** What a card has inside when it is big enough for the pictures. */
function Face({ rank, suit, fourColors }: { rank: string; suit: SuitName; fourColors: boolean }) {
  if (isFace(rank))
    return (
      <>
        <CourtHalf rank={rank} suit={suit} />
        <CourtHalf rank={rank} suit={suit} flipped />
      </>
    );
  return (
    <>
      <Corner rank={rank} suit={suit} big />
      {rank === "A" ? (
        <img src={aceArt(suit, fourColors)} alt="" draggable={false} className="absolute bottom-[9cqw] right-[7cqw] h-[72cqw] w-[64cqw] object-contain" />
      ) : (
        <SuitShape suit={suit} className="absolute bottom-[9cqw] right-[8cqw] size-[62cqw]" />
      )}
    </>
  );
}

/**
 * One card, 5:7. `width` is its only size (any CSS length): everything inside follows it.
 * Under 56 px the pictures give way to a big rank and a big suit.
 */
export function PlayingCard({
  face,
  back,
  width,
  label,
  gold = false,
  dim = false,
  fourColors = false,
  className,
  style,
}: {
  /** Null = face down. */
  face: { rank: string; suit: SuitName } | null;
  back: CardBack;
  width: string;
  label: string;
  /** Golden card: a manilha, one of the winning five. */
  gold?: boolean;
  dim?: boolean;
  fourColors?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const picture = face ? (gold ? GOLD : null) : backArt(back);
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("relative block shrink-0 select-none [container-type:size]", dim && "brightness-50", className)}
      style={{ width, aspectRatio: "5 / 7", ...style }}
    >
      <span
        className="absolute inset-0 block overflow-hidden rounded-[8cqw]"
        style={{
          backgroundColor: face ? PAPER : BACK_COLOR[back],
          backgroundImage: picture ? `url(${picture})` : undefined,
          backgroundSize: "100% 100%",
          boxShadow: gold ? "inset 0 0 0 2cqw #b87a12" : `inset 0 0 0 2.5cqw ${BLACK}`,
          color: face ? suitColor(face.suit, fourColors) : undefined,
        }}
      >
        {face && (
          <>
            <span className="absolute inset-0 hidden @min-[56px]:block">
              <Face {...face} fourColors={fourColors} />
            </span>
            <span className="absolute inset-0 @min-[56px]:hidden">
              <span className={cn("absolute left-[8cqw] top-[5cqw] text-[62cqw] leading-[0.86]", face.rank.length > 1 && "tracking-[-0.08em]")}>
                {face.rank}
              </span>
              <SuitShape suit={face.suit} className="absolute bottom-[9cqw] right-[9cqw] size-[56cqw]" />
            </span>
          </>
        )}
      </span>
    </span>
  );
}
