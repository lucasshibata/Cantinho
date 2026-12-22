/** Pure layout: the biggest tile size (px) at which every meld fits the table area without scrolling. */

export interface MeldShape {
  tiles: number;
  invalid: boolean;
}

export const MAX_TILE_PX = 60;
export const MIN_TILE_PX = 12;
/** Space between the tiles of a meld (room for the colored rings), relative to the tile. */
export const TILE_GAP = 0.12;

/** Meld box geometry, all relative to the tile width `t`. */
export function meldWidth(tiles: number, invalid: boolean, t: number): number {
  const base = tiles * t + (tiles - 1) * TILE_GAP * t + 0.4 * t + 0.1 * t;
  return invalid ? Math.max(base, 5 * t) : base;
}

export function fitTileSize(melds: readonly MeldShape[], width: number, height: number): number {
  if (melds.length === 0 || width <= 0 || height <= 0) return MAX_TILE_PX;
  const usableW = width * 0.97;
  for (let t = MAX_TILE_PX; t > MIN_TILE_PX; t -= 1) {
    const gap = 0.45 * t;
    let rows = 0;
    let used = 0;
    let rowInvalid = false;
    let total = 0;
    const closeRow = () => {
      total += 1.36 * t + 0.5 * t + (rowInvalid ? 0.85 * t : 0);
      rows += 1;
    };
    for (const m of melds) {
      const w = meldWidth(m.tiles, m.invalid, t);
      if (used > 0 && used + gap + w > usableW) {
        closeRow();
        used = 0;
        rowInvalid = false;
      }
      used += (used > 0 ? gap : 0) + w;
      rowInvalid = rowInvalid || m.invalid;
    }
    closeRow();
    total += (rows - 1) * gap;
    if (total <= height * 0.98) return t;
  }
  return MIN_TILE_PX;
}
