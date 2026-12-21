"use client";

import type { CSSProperties } from "react";
import { tileById } from "./tiles";
import type { Color } from "./types";

/**
 * The ONLY place that draws a tile (TV and phone). Flat colors, no gradients. Each color also has
 * its own symbol under the number so it reads without seeing colors (colorblind players):
 * red = circle, blue = square, yellow = triangle, black = diamond; the joker is a star.
 *
 * Size comes from the CSS variable `--tile` (tile width) set by the parent, or the `size` prop.
 * Height is 1.36 x the width. Everything inside scales with `em` (font-size = width).
 */

export const COLOR_LABEL: Record<Color, string> = {
  red: "Vermelho",
  blue: "Azul",
  yellow: "Amarelo",
  black: "Preto",
};

/** Ink of the number and symbol per color (on the cream face). */
export const COLOR_INK: Record<Color, string> = {
  red: "#d42a2a",
  blue: "#1f5fd1",
  yellow: "#d98a00",
  black: "#1c1c22",
};

const FACE = "#f6efdf";
const EDGE = "#c9b994";
const JOKER_INK = "#8a2be2";

export interface TileViewProps {
  tileId: string;
  /** CSS length or px. Default: `var(--tile)`. */
  size?: number | string;
  /** Picked by the player (tap to select): lifted with a yellow ring. */
  selected?: boolean;
  /** Came from the rack this turn: subtle green ring. */
  placed?: boolean;
  /** Was on the table and moved this turn: subtle blue ring. */
  moved?: boolean;
  /** Just drawn: gentle glow. */
  fresh?: boolean;
  /** Faded (not usable now). */
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
}

function ColorSymbol({ color }: { color: Color }) {
  const fill = COLOR_INK[color];
  return (
    <svg viewBox="0 0 10 10" width="0.36em" height="0.36em" aria-hidden="true">
      {color === "red" && <circle cx="5" cy="5" r="4.2" fill={fill} />}
      {color === "blue" && <rect x="1" y="1" width="8" height="8" fill={fill} />}
      {color === "yellow" && <polygon points="5,0.6 9.6,9.2 0.4,9.2" fill={fill} />}
      {color === "black" && <polygon points="5,0.3 9.7,5 5,9.7 0.3,5" fill={fill} />}
    </svg>
  );
}

function Star() {
  return (
    <svg viewBox="0 0 24 24" width="0.72em" height="0.72em" aria-hidden="true">
      <polygon
        points="12,1.5 14.9,8.6 22.5,9.2 16.7,14.1 18.5,21.6 12,17.6 5.5,21.6 7.3,14.1 1.5,9.2 9.1,8.6"
        fill={JOKER_INK}
      />
    </svg>
  );
}

export function tileLabel(tileId: string): string {
  const tile = tileById(tileId);
  return tile.kind === "joker" ? "Curinga" : `${tile.value} ${COLOR_LABEL[tile.color].toLowerCase()}`;
}

export function TileView({
  tileId,
  size = "var(--tile, 2.5rem)",
  selected = false,
  placed = false,
  moved = false,
  fresh = false,
  dim = false,
  className,
  style,
}: TileViewProps) {
  const tile = tileById(tileId);
  const ring = selected
    ? "0 0 0 0.09em #fde047"
    : placed
      ? "0 0 0 0.07em #22c55e"
      : moved
        ? "0 0 0 0.07em #38bdf8"
        : fresh
          ? "0 0 0.25em 0.05em #fde047"
          : "none";
  return (
    <div
      role="img"
      aria-label={tileLabel(tileId)}
      className={className}
      style={{
        fontSize: size,
        width: "1em",
        height: "1.36em",
        flex: "none",
        boxSizing: "border-box",
        borderRadius: "0.14em",
        background: FACE,
        border: `0.04em solid ${EDGE}`,
        boxShadow: `0 0.06em 0 ${EDGE}${ring === "none" ? "" : `, ${ring}`}`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.04em",
        opacity: dim ? 0.45 : 1,
        transform: selected ? "translateY(-0.14em)" : undefined,
        transition: "transform 120ms ease, opacity 120ms ease",
        userSelect: "none",
        ...style,
      }}
    >
      {tile.kind === "joker" ? (
        <Star />
      ) : (
        <>
          <span
            style={{
              color: COLOR_INK[tile.color],
              fontWeight: 900,
              fontSize: "0.56em",
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
              letterSpacing: tile.value >= 10 ? "-0.06em" : undefined,
            }}
          >
            {tile.value}
          </span>
          <ColorSymbol color={tile.color} />
        </>
      )}
    </div>
  );
}

/** Face-down tile (pool counter, other players' racks). */
export function TileBack({ size = "var(--tile, 2.5rem)", className }: { size?: number | string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        fontSize: size,
        width: "1em",
        height: "1.36em",
        flex: "none",
        boxSizing: "border-box",
        borderRadius: "0.14em",
        background: "#b5562f",
        border: "0.04em solid #7a3518",
        boxShadow: "0 0.06em 0 #7a3518",
      }}
    />
  );
}
