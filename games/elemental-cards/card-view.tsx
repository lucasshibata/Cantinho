import { Icon, cn, type IconName } from "@party-games/ui";
import type { Card, Element } from "./types";

export const ELEMENT_LOOK: Record<Element, { icon: IconName; label: string; bg: string }> = {
  fire: { icon: "fire", label: "Fogo", bg: "bg-gradient-to-b from-orange-400 to-red-600" },
  water: { icon: "water", label: "Água", bg: "bg-gradient-to-b from-sky-400 to-blue-700" },
  ice: { icon: "ice", label: "Gelo", bg: "bg-gradient-to-b from-cyan-200 to-sky-400" },
};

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

/**
 * A card face; `null` renders the back (hidden card).
 * The outer box is the size container, so inner units (cqw) are relative to the card itself.
 */
export function CardView({ card, size = "md", className }: CardViewProps) {
  const look = card ? ELEMENT_LOOK[card.element] : null;
  return (
    <div
      role="img"
      aria-label={look && card ? `${look.label} ${card.value}` : "Carta virada"}
      className={cn("aspect-[5/7] [container-type:inline-size]", sizes[size], className)}
    >
      <div
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-[2cqw] rounded-[12cqw] font-black shadow-xl ring-[2cqw]",
          look && card
            ? cn(look.bg, "ring-white/70", card.element === "ice" ? "text-sky-950" : "text-white")
            : "bg-slate-700 text-white/30 ring-white/20",
        )}
      >
        {look && card ? (
          <>
            <span aria-hidden className="text-[32cqw] leading-none">
              <Icon name={look.icon} />
            </span>
            <span className="text-[44cqw] leading-none">{card.value}</span>
            <span className="text-[11cqw] font-bold uppercase tracking-widest opacity-80">
              {look.label}
            </span>
          </>
        ) : (
          <span className="text-[45cqw] leading-none">?</span>
        )}
      </div>
    </div>
  );
}
