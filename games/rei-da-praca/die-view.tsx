"use client";
/** One die. The final art replaces only this file (flat color + icon for now). */
import { Icon, cn } from "@party-games/ui";
import type { Face } from "./types";

export interface DieViewProps {
  face: Face | null;
  /** Marked to be rolled again on the next roll ("vai trocar"). */
  marked?: boolean;
  rolling?: boolean;
  /** CSS length; default "var(--die)". */
  size?: string;
  onClick?: () => void;
  disabled?: boolean;
}

const FACE_STYLE: Record<Face, { bg: string; fg: string; label: string }> = {
  "1": { bg: "bg-stone-100", fg: "text-ink", label: "1" },
  "2": { bg: "bg-stone-100", fg: "text-ink", label: "2" },
  "3": { bg: "bg-stone-100", fg: "text-ink", label: "3" },
  smash: { bg: "bg-rose-600", fg: "text-white", label: "pancada" },
  heart: { bg: "bg-pink-400", fg: "text-white", label: "coração" },
  energy: { bg: "bg-amber-300", fg: "text-ink", label: "raio" },
};

export const DIE_CSS = `
@keyframes rdp-die-shake {
  0% { transform: rotate(0) translateY(0); }
  20% { transform: rotate(-14deg) translateY(-6%); }
  40% { transform: rotate(12deg) translateY(4%); }
  60% { transform: rotate(-9deg) translateY(-4%); }
  80% { transform: rotate(6deg) translateY(2%); }
  100% { transform: rotate(0) translateY(0); }
}
.rdp-die-rolling { animation: rdp-die-shake 0.5s ease-in-out; }
@media (prefers-reduced-motion: reduce) { .rdp-die-rolling { animation: none; } }
`;

function FaceContent({ face }: { face: Face | null }) {
  if (face === null) return <span className="font-black opacity-40">?</span>;
  if (face === "smash") return <Icon name="swords" />;
  if (face === "heart") return <Icon name="heart" />;
  if (face === "energy") return <Icon name="zap" />;
  return <span className="font-black leading-none">{face}</span>;
}

/** Corner badge on a die marked to be rolled again. */
function SwapBadge() {
  return (
    <span
      aria-hidden
      className="absolute -right-[18%] -top-[18%] inline-flex items-center justify-center rounded-full bg-sky-400 p-[12%] text-ink ring-2 ring-ink"
      style={{ fontSize: "40%" }}
    >
      <Icon name="reroll" />
    </span>
  );
}

export function DieView({
  face,
  marked = false,
  rolling = false,
  size = "var(--die)",
  onClick,
  disabled = false,
}: DieViewProps) {
  const style = face ? FACE_STYLE[face] : null;
  const className = cn(
    "relative inline-flex shrink-0 select-none items-center justify-center rounded-[18%] border-[3px] shadow-md transition-transform",
    style ? `${style.bg} ${style.fg}` : "bg-ink-3/90 text-white",
    marked ? "translate-y-[8%] border-dashed border-sky-300 ring-4 ring-sky-400" : "border-ink/60",
    rolling && "rdp-die-rolling",
    disabled && "opacity-60",
  );
  const boxStyle = {
    width: size,
    height: size,
    minWidth: 44,
    minHeight: 44,
    fontSize: `calc(${size} * 0.55)`,
  };
  const label = face
    ? `Dado ${FACE_STYLE[face].label}${marked ? ", vai trocar" : ""}`
    : "Dado ainda não rolado";

  if (onClick) {
    return (
      <>
        <style>{DIE_CSS}</style>
        <button
          type="button"
          className={cn(className, "touch-manipulation")}
          style={boxStyle}
          onClick={onClick}
          disabled={disabled}
          aria-pressed={marked}
          aria-label={label}
        >
          <FaceContent face={face} />
          {marked && <SwapBadge />}
        </button>
      </>
    );
  }
  return (
    <>
      <style>{DIE_CSS}</style>
      <span className={className} style={boxStyle} role="img" aria-label={label}>
        <FaceContent face={face} />
        {marked && <SwapBadge />}
      </span>
    </>
  );
}
