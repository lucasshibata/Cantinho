import { cn, type IconName } from "@party-games/ui";
import { ATTACK_CSS, STYLE_HREF } from "./attack-styles";
import { HIGH_CARD_VALUE } from "./rules";
import type { Card, Element } from "./types";

/** Frame art (apps/web/public, 600x800 webp). */
interface ElementLook {
  icon: IconName;
  label: string;
  image: string;
  /** Where the number goes: the art window of the frame, in % of the card (top, bottom, left, right). */
  window: { top: number; bottom: number; left: number; right: number };
  /** Parchment strip under the window, same units. */
  strip: { top: number; bottom: number; left: number; right: number };
  /** Number colors: fill and outline. */
  fill: string;
  outline: string;
  /** Strip label color. */
  stripText: string;
  /** Pulsing glow behind strong cards (value >= HIGH_CARD_VALUE). */
  glow: string;
}

export const ELEMENT_LOOK: Record<Element, ElementLook> = {
  fire: {
    icon: "fire",
    label: "Fogo",
    image: "/elemental-cards/carta_fogo.webp",
    window: { top: 16, bottom: 38, left: 21, right: 21 },
    strip: { top: 67, bottom: 17, left: 20, right: 20 },
    fill: "#fff7e0",
    outline: "#7a2a08",
    stripText: "#7a2a08",
    glow: "#ff8a1f",
  },
  water: {
    icon: "water",
    label: "Água",
    image: "/elemental-cards/carta_agua.webp",
    window: { top: 14, bottom: 33, left: 19, right: 19 },
    strip: { top: 71, bottom: 14, left: 17, right: 17 },
    fill: "#ffffff",
    outline: "#0b3a63",
    stripText: "#0b3a63",
    glow: "#38bdf8",
  },
  ice: {
    icon: "ice",
    label: "Gelo",
    image: "/elemental-cards/carta_gelo.webp",
    window: { top: 15, bottom: 35, left: 19, right: 19 },
    strip: { top: 69, bottom: 15, left: 18, right: 18 },
    fill: "#ffffff",
    outline: "#1d4f7c",
    stripText: "#1d4f7c",
    glow: "#a5f3fc",
  },
};

/** Card back, cropped and aligned to the same frame box as the faces. */
const BACK_IMAGE = "/elemental-cards/carta_verso.webp";

/** Card width presets. Everything inside scales with the width (container query units). */
const sizes = {
  sm: "w-20",
  md: "w-32",
  lg: "w-56",
  xl: "w-[16rem]",
  /** Fills the parent (used for the hand on phones). */
  fill: "w-full",
} as const;

export interface CardViewProps {
  card: Card | null;
  size?: keyof typeof sizes;
  className?: string;
}

export function isStrongCard(card: Card): boolean {
  return card.value >= HIGH_CARD_VALUE;
}

/**
 * A card face; `null` renders the back (hidden card). Strong cards (10+) glow behind.
 * The outer box is the size container, so inner units (cqw) are relative to the card itself.
 */
export function CardView({ card, size = "md", className }: CardViewProps) {
  const look = card ? ELEMENT_LOOK[card.element] : null;
  const box = (r: { top: number; bottom: number; left: number; right: number }) => ({
    top: `${r.top}%`,
    bottom: `${r.bottom}%`,
    left: `${r.left}%`,
    right: `${r.right}%`,
  });
  return (
    <div
      role="img"
      aria-label={look && card ? `${look.label} ${card.value}` : "Carta virada"}
      className={cn("relative aspect-[3/4] [container-type:inline-size]", sizes[size], className)}
    >
      {look && card ? (
        <>
          {isStrongCard(card) && (
            <>
              <style href={STYLE_HREF} precedence="default">
                {ATTACK_CSS}
              </style>
              <div aria-hidden className="ec-glow" style={{ background: look.glow }} />
            </>
          )}
          <img
            src={look.image}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none drop-shadow-[0_0.6cqw_1cqw_rgba(0,0,0,0.5)]"
          />
          <div className="absolute flex items-center justify-center" style={box(look.window)}>
            <span
              aria-hidden
              className="font-black leading-none tabular-nums"
              style={{
                fontSize: "48cqw",
                color: look.fill,
                WebkitTextStroke: `2.2cqw ${look.outline}`,
                paintOrder: "stroke fill",
                textShadow: `0 2cqw 0 ${look.outline}`,
              }}
            >
              {card.value}
            </span>
          </div>
          <div className="absolute flex items-center justify-center" style={box(look.strip)}>
            <span
              className="text-[9cqw] font-black uppercase tracking-widest"
              style={{ color: look.stripText }}
            >
              {look.label}
            </span>
          </div>
        </>
      ) : (
        <img
          src={BACK_IMAGE}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none drop-shadow-[0_0.6cqw_1cqw_rgba(0,0,0,0.5)]"
        />
      )}
    </div>
  );
}
