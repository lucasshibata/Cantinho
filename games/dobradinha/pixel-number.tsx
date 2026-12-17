import type { CSSProperties } from "react";

/**
 * Pixel-art digits drawn by hand on a 5x7 grid (the Pixelify font made 2, 5 and 8 hard to read on
 * the cards). Each digit is a set of square "pixels" (a bit wider than tall, see `BOLD`) with the
 * classic, unmistakable shapes (flat-bottom 2, flag-top 5, two stacked rings for 8).
 */
const GLYPHS: Record<string, readonly string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "#.#..", "..#..", "..#..", "..#..", "#####"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
};

const W = 5;
const H = 7;
const GAP = 1;
/** Faux bold: every pixel is a bit wider, so vertical strokes read at corner size. */
const BOLD = 0.35;

/** One SVG path with a unit square per lit pixel, digits side by side. */
function pathFor(text: string): string {
  let d = "";
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch];
    if (!rows) return;
    const ox = i * (W + GAP);
    rows.forEach((row, y) => {
      [...row].forEach((cell, x) => {
        if (cell === "#") d += `M${ox + x} ${y}h${1 + BOLD}v1h-${1 + BOLD}z`;
      });
    });
  });
  return d;
}

export interface PixelNumberProps {
  value: number;
  /** Digit height as a CSS length (e.g. "30cqw", "6rem"); the width follows. */
  height: string;
  className?: string;
  /** Extra inline style (positioning); height and width are set here. */
  style?: CSSProperties;
}

/** A number in pixel-art digits, filled with `currentColor`. */
export function PixelNumber({ value, height, className, style }: PixelNumberProps) {
  const text = String(Math.max(0, Math.round(value)));
  const width = text.length * (W + GAP) - GAP + BOLD;
  return (
    <svg
      viewBox={`0 0 ${width} ${H}`}
      className={className}
      style={{ ...style, height, width: `calc(${height} * ${width / H})` }}
      shapeRendering="crispEdges"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={pathFor(text)} />
    </svg>
  );
}
