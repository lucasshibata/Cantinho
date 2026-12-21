import { COPIES, JOKERS, JOKER_PENALTY, MAX_VALUE } from "./constants";
import { COLORS, type Color, type Tile } from "./types";

/**
 * The fixed catalog of the 106 tiles. Ids are short and readable:
 * `<color initial><value><copy>` for numbers (`r7a`, `b13b`) and `j1`/`j2` for jokers.
 * Pure and safe on host and controller (the phone decodes ids with `tileById`).
 */

const COLOR_INITIAL: Record<Color, string> = { red: "r", blue: "b", yellow: "y", black: "k" };
const COPY_SUFFIX = "abcdefgh";

function buildCatalog(): Tile[] {
  const tiles: Tile[] = [];
  for (const color of COLORS) {
    for (let value = 1; value <= MAX_VALUE; value++) {
      for (let copy = 0; copy < COPIES; copy++) {
        tiles.push({ id: `${COLOR_INITIAL[color]}${value}${COPY_SUFFIX[copy]}`, kind: "number", value, color });
      }
    }
  }
  for (let j = 1; j <= JOKERS; j++) tiles.push({ id: `j${j}`, kind: "joker" });
  return tiles;
}

/** All tiles, in catalog order (colors, values, copies, then jokers). */
export const ALL_TILES: readonly Tile[] = buildCatalog();

const BY_ID: ReadonlyMap<string, Tile> = new Map(ALL_TILES.map((t) => [t.id, t]));

export const ALL_TILE_IDS: readonly string[] = ALL_TILES.map((t) => t.id);

export function isTileId(id: unknown): id is string {
  return typeof id === "string" && BY_ID.has(id);
}

/** The tile with this id. Throws on unknown ids: validate untrusted ids with `isTileId` first. */
export function tileById(id: string): Tile {
  const tile = BY_ID.get(id);
  if (!tile) throw new Error(`Unknown tile id: ${id}`);
  return tile;
}

export function isJoker(id: string): boolean {
  return tileById(id).kind === "joker";
}

/** Penalty value of a tile left on a rack: its number, or `JOKER_PENALTY` for a joker. */
export function rackValue(id: string): number {
  const tile = tileById(id);
  return tile.kind === "joker" ? JOKER_PENALTY : tile.value;
}

/** Sum of `rackValue` over a rack. */
export function rackPoints(ids: readonly string[]): number {
  return ids.reduce((sum, id) => sum + rackValue(id), 0);
}

/** Fisher-Yates on a copy, driven by the room's random (deterministic in tests). */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** A freshly shuffled pool with every tile. */
export function newPool(random: () => number): string[] {
  return shuffle(ALL_TILE_IDS, random);
}

/** Rack order "by color": color (COLORS order), then value; jokers last. */
export function sortByColor(ids: readonly string[]): string[] {
  return [...ids].sort((a, b) => colorKey(a) - colorKey(b) || a.localeCompare(b));
}

/** Rack order "by number": value, then color; jokers last. */
export function sortByNumber(ids: readonly string[]): string[] {
  return [...ids].sort((a, b) => numberKey(a) - numberKey(b) || a.localeCompare(b));
}

function colorKey(id: string): number {
  const t = tileById(id);
  return t.kind === "joker" ? 1_000 : COLORS.indexOf(t.color) * 100 + t.value;
}

function numberKey(id: string): number {
  const t = tileById(id);
  return t.kind === "joker" ? 1_000 : t.value * 10 + COLORS.indexOf(t.color);
}
