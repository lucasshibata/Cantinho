"use client";
/** One die: the face art (`art.ts`); number faces use the plain face and the number is written here. */
import { FACE_TEXT_SIZE } from "@party-games/dice";
import { Icon, cn } from "@party-games/ui";
import { DIE_FACE_URL } from "./art";
import { NUMBER_COLOR } from "./dice-skin";
import type { Face } from "./types";

export interface DieViewProps {
  face: Face | null;
  /** Marked to be rolled again on the next roll ("vai trocar"). */
  marked?: boolean;
  rolling?: boolean;
  /** Place in the tray, where the 3D die lands. */
  slot?: number;
  /** Its 3D die is in the air: keeps the room, shows nothing. */
  hidden?: boolean;
  /** CSS length; default "var(--die)". */
  size?: string;
  onClick?: () => void;
  disabled?: boolean;
}

const FACE_LABEL: Record<Face, string> = {
  "1": "1",
  "2": "2",
  "3": "3",
  smash: "pancada",
  heart: "coração",
  energy: "raio",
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
  const number = face === null ? "?" : face === "1" || face === "2" || face === "3" ? face : null;
  return (
    <>
      <img
        src={DIE_FACE_URL[face ?? "blank"]}
        alt=""
        draggable={false}
        decoding="sync"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      {number && (
        <span
          className={cn("relative font-black leading-none", face === null && "opacity-40")}
          style={{ color: NUMBER_COLOR }}
        >
          {number}
        </span>
      )}
    </>
  );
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
  slot,
  hidden = false,
  size = "var(--die)",
  onClick,
  disabled = false,
}: DieViewProps) {
  const className = cn(
    "relative inline-flex shrink-0 select-none items-center justify-center rounded-[14%] shadow-md transition-transform",
    marked &&
      "translate-y-[8%] outline-dashed outline-[3px] outline-offset-2 outline-sky-300 ring-4 ring-sky-400",
    rolling && "rdp-die-rolling",
    disabled && "opacity-60",
  );
  const boxStyle = {
    width: size,
    height: size,
    minWidth: 44,
    minHeight: 44,
    fontSize: `calc(${size} * ${FACE_TEXT_SIZE})`,
    visibility: hidden ? ("hidden" as const) : undefined,
  };
  const label = face
    ? `Dado ${FACE_LABEL[face]}${marked ? ", vai trocar" : ""}`
    : "Dado ainda não rolado";

  if (onClick) {
    return (
      <>
        <style>{DIE_CSS}</style>
        <button
          type="button"
          data-die-slot={slot}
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
      <span
        data-die-slot={slot}
        className={className}
        style={boxStyle}
        role="img"
        aria-label={label}
      >
        <FaceContent face={face} />
        {marked && <SwapBadge />}
      </span>
    </>
  );
}
