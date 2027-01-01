import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import {
  ART,
  PIECE_POSES,
  categoryArt,
  dishArt,
  encounterArt,
  medalArt,
  paintingArt,
  sceneArt,
  souvenirArt,
  spaceArt,
  travelerArt,
  type SceneId,
} from "./art";
import { VIEW_PARTS, type AwardId, type Category, type SpaceKind, type ViewKind } from "./config";

/* Pieces of the look shared by the TV, the phones and the tutorial. Sizes come from outside or `em`. */

export const PAPER = "#f4ead5";
export const INK = "#2b2a33";

export const SPACE_COLORS: Readonly<Record<SpaceKind, string>> = {
  village: "#8c7a5b",
  inn: "#a5483a",
  market: "#b8702d",
  rice: "#a88a1f",
  temple: "#8a4f7d",
  spring: "#3c7f8c",
  encounter: "#5d5f8f",
  bamboo: "#4d7c4a",
  mountain: "#5a6b7d",
  sea: "#2f6690",
};

/** A decoration: nothing to read in it. */
export function Picture({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("pointer-events-none max-w-none select-none", className)} style={style} />;
}

interface IconProps {
  className?: string;
}
const icon = (src: string, className?: string) => <Picture src={src} className={cn("size-[1em] object-contain", className)} />;

export const SpaceIcon = ({ kind, className }: IconProps & { kind: SpaceKind }) => icon(spaceArt(kind), className);
export const CategoryIcon = ({ category, className }: IconProps & { category: Category }) => icon(categoryArt(category), className);
export const SouvenirIcon = ({ itemId, className }: IconProps & { itemId: string }) => icon(souvenirArt(itemId), className);
export const DishIcon = ({ dishId, className }: IconProps & { dishId: string }) => icon(dishArt(dishId), className);
export const AwardMedal = ({ award, className }: IconProps & { award: AwardId }) => icon(medalArt(award), className);
/** To sit inside a line of text. */
export const CoinIcon = ({ className }: IconProps) => icon(ART.coin, className);
export const PointIcon = ({ className }: IconProps) => icon(ART.point, className);

/** Illustration of a place: fills the box it gets. */
export const SpaceScene = ({ kind, className }: IconProps & { kind: SceneId }) => (
  <Picture src={sceneArt(kind)} className={cn("object-cover", className)} />
);

/** Somebody from the waist up, over paper. */
const Bust = ({ src, className }: IconProps & { src: string }) => (
  <span className={cn("block overflow-hidden", className)} style={{ background: "#e6d6b4", borderRadius: "10%" }}>
    <Picture src={src} className="size-full object-contain object-bottom" />
  </span>
);
export const TravelerPortrait = ({ travelerId, className }: IconProps & { travelerId: string }) => (
  <Bust src={travelerArt(travelerId)} className={className} />
);
export const EncounterPortrait = ({ encounterId, className }: IconProps & { encounterId: string }) => (
  <Bust src={encounterArt(encounterId)} className={className} />
);

/** The traveler inside the round wooden frame. */
export function FramedPortrait({ travelerId, className }: IconProps & { travelerId: string }) {
  return (
    <span className={cn("relative block", className)}>
      <Picture src={ART.portraitFrame} className="size-full object-contain" />
      <span className="absolute inset-[14%] overflow-hidden rounded-full">
        <Picture src={travelerArt(travelerId)} className="size-full object-cover object-top" />
      </span>
    </span>
  );
}

/** Piece on the path, with the robe in the player's color. `step`: spaces walked; without it, standing. */
export function TravelerPiece({ color, step, className }: IconProps & { color: string; step?: number }) {
  const shown = step === undefined ? 0 : 1 + (step % 2);
  return (
    <span className={cn("relative isolate block aspect-[112/176]", className)}>
      {PIECE_POSES.map(({ figure, robe }, i) => {
        const mask = `url("${robe}") center bottom / contain no-repeat`;
        return (
          <span key={figure} className="absolute inset-0 isolate" style={{ visibility: i === shown ? "visible" : "hidden" }}>
            <Picture src={figure} className="absolute inset-0 size-full object-contain object-bottom" />
            <span className="absolute inset-0 mix-blend-multiply" style={{ background: color, mask, WebkitMask: mask }} />
          </span>
        );
      })}
    </span>
  );
}

/** The painting split in vertical panels; the first `revealed` are painted, the others blank paper. */
export function Painting({ view, revealed, className }: IconProps & { view: ViewKind; revealed: number }) {
  const parts = VIEW_PARTS[view];
  const width = 300 / parts;
  return (
    <svg viewBox="0 0 300 120" className={className} data-view={view} data-revealed={revealed} aria-hidden>
      <rect width="300" height="120" fill={PAPER} />
      <image href={paintingArt(view)} width="300" height="120" preserveAspectRatio="xMidYMid slice" />
      {Array.from({ length: parts }, (_, i) => (
        <g key={i}>
          {i >= revealed && (
            <>
              <rect x={i * width} width={width} height="120" fill="#e9dcc0" />
              <text x={i * width + width / 2} y={70} textAnchor="middle" fontSize="30" fill={INK} opacity={0.35}>
                {i + 1}
              </text>
            </>
          )}
          {i > 0 && <rect x={i * width - 0.75} width="1.5" height="120" fill={i < revealed ? PAPER : INK} opacity={i < revealed ? 0.8 : 0.3} />}
        </g>
      ))}
      <path d="M1.5 1.5H298.5V118.5H1.5Z" fill="none" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

/** The valley behind everything, right above `body::before`. `dim`: the phone has white icons over it. */
export const Scenery = ({ dim = false }: { dim?: boolean }) => (
  <div aria-hidden className="pointer-events-none fixed inset-0 bg-cover bg-center" style={{ zIndex: -1, backgroundColor: "#8fa39a", backgroundImage: `url(${ART.scenery})` }}>
    {dim && <div className="absolute inset-0" style={{ background: INK, opacity: 0.6 }} />}
  </div>
);
