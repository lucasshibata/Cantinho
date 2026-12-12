"use client";

import type { CSSProperties } from "react";
import type { Color } from "./types";

/**
 * The ONLY place that draws a stone. Flat colors plus one SVG symbol per color (so the colors
 * can be told apart without seeing them). Swap the body of `StoneView` when the real art arrives.
 */

export const COLOR_LABEL: Record<Color, string> = {
  black: "Basalto",
  white: "Calcário",
  red: "Coral",
  blue: "Anil",
  yellow: "Ocre",
};

interface Look {
  fill: string;
  edge: string;
  mark: string;
}

const LOOK: Record<Color, Look> = {
  black: { fill: "#2f3140", edge: "#14151d", mark: "#e5e7eb" },
  white: { fill: "#efe9d8", edge: "#a79f8a", mark: "#6b6558" },
  red: { fill: "#e4572e", edge: "#8f2a10", mark: "#ffffff" },
  blue: { fill: "#3556c8", edge: "#1b2f7a", mark: "#ffffff" },
  yellow: { fill: "#f2b632", edge: "#9a6c06", mark: "#5a3d00" },
};

function Symbol({ color, mark }: { color: Color; mark: string }) {
  switch (color) {
    case "black":
      return <circle cx="12" cy="12" r="5" fill={mark} />;
    case "white":
      return <path d="M12 6 18 12 12 18 6 12Z" fill={mark} />;
    case "red":
      return <path d="M12 6.5 18 17.5H6Z" fill={mark} />;
    case "blue":
      return <rect x="7.5" y="7.5" width="9" height="9" fill={mark} />;
    case "yellow":
      return <path d="M10.2 6h3.6v4.2H18v3.6h-4.2V18h-3.6v-4.2H6v-3.6h4.2Z" fill={mark} />;
  }
}

export interface StoneViewProps {
  /** null draws an empty slot. */
  color: Color | null;
  /** CSS length or px number. Default: the surrounding `--stone`. */
  size?: number | string;
  /** Translucent dashed stone: a preview of a stone that is not there yet. */
  ghost?: boolean;
  /** Very faint hint (the color a wall cell expects). */
  faint?: boolean;
  /** Bright ring around the stone. */
  highlight?: boolean;
  /** Faded: not the focus right now. */
  dim?: boolean;
  className?: string;
}

export function StoneView({
  color,
  size = "var(--stone)",
  ghost = false,
  faint = false,
  highlight = false,
  dim = false,
  className,
}: StoneViewProps) {
  const px = typeof size === "number" ? `${size}px` : size;
  const style: CSSProperties = {
    width: px,
    height: px,
    opacity: faint ? 0.3 : ghost ? 0.6 : dim ? 0.35 : 1,
    filter: highlight ? "drop-shadow(0 0 0.18em #fde047) drop-shadow(0 0 0.1em #fde047)" : undefined,
    flex: "none",
  };
  const look = color ? LOOK[color] : null;
  return (
    <svg
      viewBox="0 0 24 24"
      style={style}
      className={className}
      role="img"
      aria-label={color ? COLOR_LABEL[color] : "Vazio"}
    >
      <rect
        x="1.2"
        y="1.2"
        width="21.6"
        height="21.6"
        rx="6"
        fill={look ? look.fill : "rgba(0,0,0,0.3)"}
        stroke={highlight ? "#fde047" : look ? look.edge : "rgba(255,255,255,0.25)"}
        strokeWidth={highlight ? 2.4 : 1.6}
        strokeDasharray={ghost || !color ? "3 2.5" : undefined}
      />
      {color && look && <Symbol color={color} mark={look.mark} />}
    </svg>
  );
}

/** The start marker (a little flag tile). */
export function MarkerView({
  size = "var(--stone)",
  dim = false,
  ghost = false,
}: {
  size?: number | string;
  dim?: boolean;
  ghost?: boolean;
}) {
  const px = typeof size === "number" ? `${size}px` : size;
  return (
    <svg
      viewBox="0 0 24 24"
      style={{ width: px, height: px, opacity: ghost ? 0.6 : dim ? 0.35 : 1, flex: "none" }}
      role="img"
      aria-label="Marcador de início"
    >
      <rect x="1.2" y="1.2" width="21.6" height="21.6" rx="6" fill="#7c3aed" stroke="#3b1c80" strokeWidth="1.6" strokeDasharray={ghost ? "3 2.5" : undefined} />
      <path d="M8 18V6h9l-2.2 3L17 12H9.6V18Z" fill="#ffffff" />
    </svg>
  );
}
