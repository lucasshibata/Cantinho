import { Icon, cn } from "@party-games/ui";
import type { IconName } from "@party-games/ui";
import type { Card } from "./types";

export type CardSize = "sm" | "md" | "lg" | "xl";

const SIZES: Record<CardSize, { box: string; big: string; corner: string; label: string; shape: number }> = {
  sm: { box: "h-20 w-14 rounded-lg", big: "text-3xl", corner: "text-[0.65rem]", label: "text-[0.6rem]", shape: 8 },
  md: { box: "h-28 w-20 rounded-xl", big: "text-5xl", corner: "text-xs", label: "text-[0.7rem]", shape: 11 },
  lg: { box: "h-40 w-28 rounded-2xl", big: "text-6xl", corner: "text-base", label: "text-sm", shape: 15 },
  xl: { box: "h-56 w-40 rounded-3xl", big: "text-8xl", corner: "text-xl", label: "text-lg", shape: 20 },
};

type ShapeKind = "circle" | "square" | "triangle" | "diamond";

interface Look {
  bg: string;
  text: string;
  shape: ShapeKind;
}

/** Flat color + shape per value range, so the value is never conveyed by color alone. */
function lookFor(value: number): Look {
  if (value <= 4) return { bg: "bg-sky-200", text: "text-sky-950", shape: "circle" };
  if (value <= 7) return { bg: "bg-emerald-200", text: "text-emerald-950", shape: "square" };
  if (value <= 9) return { bg: "bg-amber-200", text: "text-amber-950", shape: "triangle" };
  return { bg: "bg-rose-200", text: "text-rose-950", shape: "diamond" };
}

function Shape({ kind, size }: { kind: ShapeKind; size: number }) {
  const common = { width: size, height: size, viewBox: "0 0 10 10", fill: "currentColor", "aria-hidden": true } as const;
  switch (kind) {
    case "circle":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4.5" />
        </svg>
      );
    case "square":
      return (
        <svg {...common}>
          <rect x="1" y="1" width="8" height="8" rx="1" />
        </svg>
      );
    case "triangle":
      return (
        <svg {...common}>
          <polygon points="5,0.5 9.5,9.5 0.5,9.5" />
        </svg>
      );
    case "diamond":
      return (
        <svg {...common}>
          <polygon points="5,0 10,5 5,10 0,5" />
        </svg>
      );
  }
}

const SPECIAL: Record<Exclude<Card["kind"], "number">, { label: string; icon: IconName; bg: string; text: string }> = {
  wild: { label: "Curinga", icon: "starburst", bg: "bg-violet-300", text: "text-violet-950" },
  skip: { label: "Passa a vez", icon: "cross", bg: "bg-slate-300", text: "text-slate-900" },
  reverse: { label: "Inverte", icon: "back", bg: "bg-orange-300", text: "text-orange-950" },
};

export function cardLabel(card: Card): string {
  return card.kind === "number" ? `Carta ${card.value}` : SPECIAL[card.kind].label;
}

export interface CardViewProps {
  /** `null` = face down. */
  card: Card | null;
  size?: CardSize;
  dimmed?: boolean;
  selected?: boolean;
  className?: string;
}

/** Original card art, drawn with CSS/SVG only. */
export function CardView({ card, size = "md", dimmed = false, selected = false, className }: CardViewProps) {
  const s = SIZES[size];
  const frame = cn(
    "relative inline-flex shrink-0 select-none flex-col items-center justify-center overflow-hidden shadow-lg ring-2",
    s.box,
    selected ? "ring-4 ring-amber-300" : "ring-black/40",
    dimmed && "opacity-40 saturate-50",
    className,
  );

  if (!card) {
    return (
      <div className={cn(frame, "bg-violet-900 text-violet-300")} aria-hidden="true">
        <div className="absolute inset-1 rounded-[inherit] border-2 border-violet-400/70" />
        <Icon name="cards" className={cn(size === "sm" ? "text-xl" : size === "md" ? "text-3xl" : "text-5xl")} />
      </div>
    );
  }

  if (card.kind !== "number") {
    const sp = SPECIAL[card.kind];
    return (
      <div className={cn(frame, sp.bg, sp.text)} role="img" aria-label={sp.label}>
        <Icon name={sp.icon} className={s.big} />
        <span className={cn("mt-1 px-1 text-center font-black uppercase leading-tight", s.label)}>{sp.label}</span>
      </div>
    );
  }

  const look = lookFor(card.value);
  return (
    <div className={cn(frame, look.bg, look.text)} role="img" aria-label={`Carta ${card.value}`}>
      <span className={cn("absolute left-1.5 top-1 font-black leading-none", s.corner)}>{card.value}</span>
      <span className={cn("absolute bottom-1 right-1.5 rotate-180 font-black leading-none", s.corner)}>{card.value}</span>
      <span className={cn("font-black leading-none tabular-nums", s.big)}>{card.value}</span>
      <span className="mt-1 flex gap-0.5">
        <Shape kind={look.shape} size={s.shape} />
        <Shape kind={look.shape} size={s.shape} />
        <Shape kind={look.shape} size={s.shape} />
      </span>
    </div>
  );
}

/** Mini hand: face-down fan with the count. */
export function MiniFan({ count }: { count: number }) {
  const shown = Math.min(count, 5);
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${count} cartas na mão`}>
      <span className="relative inline-block h-9 w-12" aria-hidden="true">
        {Array.from({ length: shown }, (_, i) => (
          <span
            key={i}
            className="absolute bottom-0 h-8 w-5 rounded bg-violet-900 ring-1 ring-violet-300"
            style={{ left: `${i * 6}px`, transform: `rotate(${(i - (shown - 1) / 2) * 8}deg)` }}
          />
        ))}
      </span>
      <span className="text-lg font-black tabular-nums text-white">{count}</span>
    </span>
  );
}
