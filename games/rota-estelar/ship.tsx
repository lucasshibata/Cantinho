import type { Position } from "./board";
import { THEME } from "./theme";

/*
 * Pixel art ships, 16 x 16, drawn here (no image files). Each row is the left half; the right one
 * is its mirror. k outline, l light, m main, d dark, w glass, f and y fire.
 */
const HALVES: Readonly<Record<Position, readonly string[]>> = {
  0: [
    ".......k", "......kl", ".....kll", ".....klm", "....klmm", "....klmk", "....klkw", "....klkw",
    "....klmk", "....kmmm", "...kkmmm", "..kdkmmm", ".kddkmmd", ".kdkkkkk", ".kk..kff", "......fy",
  ],
  1: [
    "........", "........", ".......k", ".....kkk", "....kwww", "...kwwww", "...kwwww", "..kkkkkk",
    ".kllllll", "klmmmmmm", "kmmymmym", "kdmmmmmm", ".kdddddd", "..kkkkkk", "....ff.f", ".....f..",
  ],
  2: [
    ".......k", ".......k", "......kl", "......kl", ".....klw", ".....kmw", "k....kmw", "kk..kkmm",
    "kdk.klmm", "kdkkklmm", "kdklmmmm", "kdlmmmmd", "klmmmddk", "kmmkkkkk", "kkk.kff.", ".....f..",
  ],
  3: [
    "........", ".......k", ".....kkl", "....klll", "...klmkk", "...kmkww", "..klmkww", "..kmmkww",
    "..kmmmkk", ".kkmmmmm", "kldkmmmm", "kmdkdmmm", "kmdkkddd", "kdk..kkk", "kkf...kf", ".ff....f",
  ],
};

const FIXED: Readonly<Record<string, string>> = { k: "#120a26", w: "#d8f6ff", f: "#ff9a2e", y: "#ffe45c" };

/** One SVG path per color, from runs of equal pixels. */
function buildPaths(position: Position): { color: string; d: string }[] {
  const theme = THEME[position];
  const palette: Record<string, string> = { ...FIXED, l: theme.light, m: theme.main, d: theme.dark };
  const paths = new Map<string, string>();
  HALVES[position].forEach((half, y) => {
    const row = half + [...half].reverse().join("");
    for (let x = 0; x < row.length; ) {
      const pixel = row[x] ?? ".";
      let end = x + 1;
      while (row[end] === pixel) end++;
      const color = palette[pixel];
      if (color) paths.set(color, `${paths.get(color) ?? ""}M${x} ${y}h${end - x}v1h${x - end}z`);
      x = end;
    }
  });
  return [...paths].map(([color, d]) => ({ color, d }));
}

const SHIPS_ART: Readonly<Record<Position, { color: string; d: string }[]>> = {
  0: buildPaths(0),
  1: buildPaths(1),
  2: buildPaths(2),
  3: buildPaths(3),
};

/** Fills its box unless `className` gives a size. */
export function ShipArt({ position, className = "size-full" }: { position: Position; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {SHIPS_ART[position].map(({ color, d }) => (
        <path key={color} d={d} fill={color} />
      ))}
    </svg>
  );
}
