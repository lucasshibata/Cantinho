import { cn } from "@party-games/ui";
import { CARD_BACK_ART } from "./art";

/** `size` and `step` (how much each card sticks out) in rem. */
const SIZES = {
  sm: { size: 2.75, text: "text-[1rem]", step: 0.13 },
  md: { size: 5.5, text: "text-[2rem]", step: 0.3 },
} as const;

const MAX_LAYERS = 6;

export interface PileStackProps {
  /** Cards still in the pile. */
  count: number;
  /** Ring color (the player's color). */
  color?: string;
  size?: keyof typeof SIZES;
  className?: string;
}

/** A stack of face-down cards: its height grows with the cards left; the top shows the count. */
export function PileStack({ count, color = "#ffffff", size = "md", className }: PileStackProps) {
  const look = SIZES[size];
  const layers = Math.min(count, MAX_LAYERS);
  const label = count === 1 ? "1 carta na pilha" : `${count} cartas na pilha`;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("relative shrink-0", className)}
      style={{
        width: `${look.size}rem`,
        height: `${look.size}rem`,
        marginTop: `${Math.max(0, layers - 1) * look.step}rem`,
      }}
    >
      {count === 0 ? (
        <div className="absolute inset-0 rounded-full border-2 border-dashed border-white/40" />
      ) : (
        Array.from({ length: layers }, (_, i) => (
          <div
            key={i}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-contain bg-center bg-no-repeat"
            style={{
              backgroundImage: `url("${CARD_BACK_ART}")`,
              boxShadow: `0 0 0 ${size === "sm" ? 2 : 3}px ${color}`,
              transform: `translateY(-${i * look.step}rem)`,
            }}
          >
            {i === layers - 1 && (
              <span className={cn("font-black tabular-nums leading-none text-white", look.text)}>
                {count}
              </span>
            )}
          </div>
        ))
      )}
    </div>
  );
}
