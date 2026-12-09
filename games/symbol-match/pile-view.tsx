import { cn } from "@party-games/ui";

const SIZES = {
  sm: { box: "h-[2.75rem] w-[2rem]", text: "text-[0.95rem]", step: 1.6 },
  md: { box: "h-[5rem] w-[3.75rem]", text: "text-[1.75rem]", step: 4 },
  lg: { box: "h-[7rem] w-[5.25rem]", text: "text-[2.5rem]", step: 5 },
} as const;

const MAX_LAYERS = 6;

export interface PileStackProps {
  /** Cards still in the pile. */
  count: number;
  /** Border/accent color (the player's color). */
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
      className={cn("relative shrink-0", look.box, className)}
      style={{ marginTop: `${Math.max(0, layers - 1) * look.step * 0.25}rem` }}
    >
      {count === 0 ? (
        <div className="absolute inset-0 rounded-lg border-2 border-dashed border-white/40" />
      ) : (
        Array.from({ length: layers }, (_, i) => {
          const top = i === layers - 1;
          return (
            <div
              key={i}
              className={cn(
                "absolute inset-0 flex items-center justify-center rounded-lg border-2 font-black text-white",
                "bg-gradient-to-br from-indigo-500 to-fuchsia-600",
                top ? "shadow-lg" : "opacity-95",
                look.text,
              )}
              style={{
                borderColor: color,
                transform: `translate(${i * 0.05}rem, -${(layers - 1 - i) * look.step * 0.25}rem)`,
              }}
            >
              {top && <span className="tabular-nums drop-shadow">{count}</span>}
            </div>
          );
        })
      )}
    </div>
  );
}
