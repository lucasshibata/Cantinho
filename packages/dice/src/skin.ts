/** How a die looks. The same images are used by the 3D die and by the still one in the page. */
export interface DieFace {
  id: string;
  /** Square image (file in `public/` or data URL); transparent corners show `edge`. */
  url: string;
  /** Written over the image, in the page font. */
  text?: string;
}

export interface DiceSkin {
  /** Each pair is on opposite sides of the die: [0] and [1], [2] and [3], [4] and [5]. */
  faces: readonly [DieFace, DieFace, DieFace, DieFace, DieFace, DieFace];
  /** Color of the rounded edges. */
  edge: string;
  textColor?: string;
}

/** Size of `DieFace.text`, as a fraction of the die. */
export const FACE_TEXT_SIZE = 0.55;

/** Values 1 to 6 in the order of `DiceSkin.faces` (opposite sides add up to 7). */
const PIP_ORDER = [1, 6, 2, 5, 3, 4] as const;

/** Pip positions on a 3 x 3 grid (0 to 8). */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function pipFaceUrl(value: number, fill: string, ink: string): string {
  const pips = (PIPS[value] ?? [])
    .map((p) => `<circle cx="${26 + (p % 3) * 24}" cy="${26 + Math.floor(p / 3) * 24}" r="9"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 100 100"><rect x="2.5" y="2.5" width="95" height="95" rx="16" fill="${fill}" stroke="${ink}" stroke-width="5"/><g fill="${ink}">${pips}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** A skin for a 1 to 6 die (face ids "1" to "6"), from one image per value. */
export function numberSkin(urlOf: (value: number) => string, edge: string): DiceSkin {
  const face = (i: 0 | 1 | 2 | 3 | 4 | 5): DieFace => ({
    id: String(PIP_ORDER[i]),
    url: urlOf(PIP_ORDER[i]),
  });
  return { faces: [face(0), face(1), face(2), face(3), face(4), face(5)], edge };
}

/** A 1 to 6 die with drawn pips, for games without dice art. */
export function pipSkin({ fill, ink }: { fill: string; ink: string }): DiceSkin {
  return numberSkin((value) => pipFaceUrl(value, fill, ink), ink);
}
