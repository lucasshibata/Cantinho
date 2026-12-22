"use client";

import type { CSSProperties } from "react";
import { JOKER_ART, TILE_ART, TILE_BACK_ART } from "./art";
import { tileById } from "./tiles";
import type { MarkLook } from "./marks";
import type { Color } from "./types";

/**
 * The ONLY place that draws a tile (TV and phone): the blank tile comes from the art (`art.ts`) and
 * the code writes the number on it. Each color also has its own symbol in the art, so it reads
 * without seeing colors (colorblind players): red = circle, blue = square, yellow = triangle,
 * black = diamond; the joker is a turquoise star.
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

/** Ink of the number per color (on the cream face). */
export const COLOR_INK: Record<Color, string> = {
  red: "#d42a2a",
  blue: "#1f5fd1",
  yellow: "#d98a00",
  black: "#1c1c22",
};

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
  /** Changed by another player: ring in their color, solid (from the rack) or dashed (moved). */
  mark?: MarkLook;
  /** Just drawn: gentle glow. */
  fresh?: boolean;
  /** Faded (not usable now). */
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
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
  mark,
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
        : mark?.kind === "placed"
          ? `0 0 0 0.09em ${mark.color}`
          : fresh
            ? "0 0 0.25em 0.05em #fde047"
            : "none";
  const dashed = mark?.kind === "moved" && !selected && !placed && !moved;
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
        borderRadius: "0.1em",
        background: `url("${tile.kind === "joker" ? JOKER_ART : TILE_ART[tile.color]}") center / 100% 100% no-repeat`,
        boxShadow: ring,
        outline: dashed ? `0.08em dashed ${mark.color}` : undefined,
        display: "flex",
        justifyContent: "center",
        opacity: dim ? 0.45 : 1,
        transform: selected ? "translateY(-0.08em)" : undefined,
        transition: "transform 120ms ease, opacity 120ms ease",
        userSelect: "none",
        ...style,
      }}
    >
      {tile.kind === "number" && (
        <span
          style={{
            color: COLOR_INK[tile.color],
            fontWeight: 900,
            fontSize: "0.7em",
            // The number sits in the empty part of the art, above the symbol.
            lineHeight: "1.32em",
            fontVariantNumeric: "tabular-nums",
            letterSpacing: tile.value >= 10 ? "-0.06em" : undefined,
            // The spacing after the last digit would push the number to the right.
            marginLeft: tile.value >= 10 ? "-0.06em" : undefined,
          }}
        >
          {tile.value}
        </span>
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
        background: `url("${TILE_BACK_ART}") center / 100% 100% no-repeat`,
      }}
    />
  );
}
