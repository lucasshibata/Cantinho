"use client";

import type { CSSProperties } from "react";
import type { Color } from "./types";

/**
 * The ONLY place that draws the game pieces ("stone" in code, a glass piece on screen). Art in
 * `apps/web/public/caleidoscopio/` (cut from the user's sheet): one glass tile per color, each with
 * its own etched symbol so the colors can be told apart without seeing them, the start marker,
 * the empty lead frame, the broken glass and the furnace plate.
 */

export const COLOR_LABEL: Record<Color, string> = {
  black: "Obsidiana",
  white: "Cristal",
  red: "Rubi",
  blue: "Safira",
  yellow: "Âmbar",
};

const ART_DIR = "/caleidoscopio";

export const PIECE_ART = {
  black: `${ART_DIR}/black.webp`,
  white: `${ART_DIR}/white.webp`,
  red: `${ART_DIR}/red.webp`,
  blue: `${ART_DIR}/blue.webp`,
  yellow: `${ART_DIR}/yellow.webp`,
  marker: `${ART_DIR}/marker.webp`,
  slot: `${ART_DIR}/slot.webp`,
  shards: `${ART_DIR}/shards.webp`,
  furnace: `${ART_DIR}/furnace.webp`,
} as const;

const HIGHLIGHT_FILTER = "drop-shadow(0 0 0.12em #fde047) drop-shadow(0 0 0.06em #fde047) brightness(1.1)";

interface PieceProps {
  /** CSS length or px number. Default: the surrounding `--stone`. */
  size?: number | string;
  /** Translucent: a preview of a piece that is not there yet. */
  ghost?: boolean;
  /** Very faint hint (the color a wall cell expects). */
  faint?: boolean;
  /** Yellow glow around the piece. */
  highlight?: boolean;
  /** Faded: not the focus right now. */
  dim?: boolean;
  className?: string;
}

function Piece({
  src,
  label,
  size = "var(--stone)",
  ghost = false,
  faint = false,
  highlight = false,
  dim = false,
  className,
}: PieceProps & { src: string; label: string }) {
  const px = typeof size === "number" ? `${size}px` : size;
  const style: CSSProperties = {
    width: px,
    height: px,
    opacity: faint ? 0.3 : ghost ? 0.55 : dim ? 0.35 : 1,
    filter: highlight ? HIGHLIGHT_FILTER : undefined,
    flex: "none",
  };
  return (
    // Small static .webp (a few KB): a plain img is enough.
    <img src={src} alt={label} role="img" draggable={false} style={style} className={className} />
  );
}

export interface StoneViewProps extends PieceProps {
  /** null draws an empty lead frame. */
  color: Color | null;
}

export function StoneView({ color, ...rest }: StoneViewProps) {
  if (!color) return <Piece src={PIECE_ART.slot} label="Vazio" {...rest} />;
  return <Piece src={PIECE_ART[color]} label={COLOR_LABEL[color]} {...rest} />;
}

/** The start marker (violet glass tile with a flag). */
export function MarkerView(props: Omit<PieceProps, "faint" | "highlight">) {
  return <Piece src={PIECE_ART.marker} label="Marcador de início" {...props} />;
}

/** Empty slot of the broken-glass row ("cacos"), drawn faint. */
export function ShardsView(props: Omit<PieceProps, "faint">) {
  return <Piece src={PIECE_ART.shards} label="Cacos" faint {...props} />;
}
