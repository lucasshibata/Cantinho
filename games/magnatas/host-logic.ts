import { BOARD_SIZE, CORNERS, LONG_SIDE, PROPERTIES, SHORT_SIDE, levelCost, mortgageValue, propertyAt, siblings } from "./board";
import { GROUP_RENT_PERCENT, HOTEL, LOT_RENT_PERCENT, TERMINAL_RENT, UTILITY_FACTOR } from "./constants";
import { money } from "./text";
import type { PropertyInfo } from "./types";

/* Pure helpers of the TV screen. All board measures are percentages of the board WIDTH. */

/** Side of the square corners, and how deep every space is. */
export const CORNER = 10;
/** Every space between corners is the same 2 x 3 piece, lying down on the left and right sides. */
export const CELL = (100 - 2 * CORNER) / LONG_SIDE;
export const BOARD_HEIGHT = 2 * CORNER + SHORT_SIDE * CELL;
/** Width over height. */
export const BOARD_ASPECT = 100 / BOARD_HEIGHT;

export type Side = "left" | "top" | "right" | "bottom" | "corner";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
}

const offset = (index: number): number => (index === 0 ? 0 : CORNER + (index - 1) * CELL);

/** "Início" at the bottom left, then clockwise. */
export function spaceRect(position: number): Rect {
  const i = ((position % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const [, jail, parking, arrest] = CORNERS;
  const [right, bottom] = [LONG_SIDE + 1, SHORT_SIDE + 1];
  const [col, row] = i <= jail ? [0, jail - i] : i <= parking ? [i - jail, 0] : i <= arrest ? [right, i - parking] : [BOARD_SIZE - i, bottom];
  const isCorner = CORNERS.some((corner) => corner === i);
  const side: Side = isCorner ? "corner" : i < jail ? "left" : i < parking ? "top" : i < arrest ? "right" : "bottom";
  return {
    x: offset(col),
    y: offset(row),
    w: col % right === 0 ? CORNER : CELL,
    h: row % bottom === 0 ? CORNER : CELL,
    side,
  };
}

/** Widest letter spacing of the font of the names, in em. */
const LETTER = 0.5;
/** Names from this length on may need three lines: smaller letters. */
const LONG_NAME = 18;
/** Room for the name in a space: the short side, without the lines and the frame (of the owner or of the art). */
const NAME_ROOM = { free: CELL - 1, framed: CELL - 1.65 };

/** Letters of a name on the board, so its longest word fits. `wide`: lying down, with the name under the icon. */
export function nameSize(name: string, framed: boolean, wide: boolean): number {
  const most = name.length >= LONG_NAME ? 1.28 : 1.4;
  if (wide) return framed ? 1.25 : most;
  const longest = Math.max(...name.split(" ").map((word) => word.length));
  return Math.min(most, NAME_ROOM[framed ? "framed" : "free"] / (longest * LETTER));
}

/** Footprint of a piece; the drawing is taller and goes up from it. */
export const PAWN_SIZE = 2.5;
export const PAWN_HEIGHT = 3.7;
/** How much of a pawn is over its space; the rest is on the table, so it never hides the name. */
const PAWN_OVERLAP = 0.7;
/** Rows are further apart in a corner, so the front one doesn't hide the back one. */
const CORNER_ROW = 1.15;
const CORNER_SLIDE = 1.35;
/** Free strip the center keeps for the first row of pawns. */
export const PAWN_MARGIN = PAWN_SIZE - PAWN_OVERLAP + 0.3;

/**
 * Center of pawn `index` of `count` pawns in the same space. Pawns stand on the inner edge of the
 * space and pile up towards the center; in the corners, over the icon and above the name.
 */
export function pawnSpot(position: number, index: number, count: number): { x: number; y: number } {
  const { x, y, w, h, side } = spaceRect(position);
  const along = Math.min(count, side === "corner" ? 4 : 2);
  const gap = side === "corner" ? Math.min(PAWN_SIZE * CORNER_SLIDE, (w - PAWN_SIZE) / 3) : PAWN_SIZE;
  const slide = ((index % along) - (along - 1) / 2) * gap;
  const row = Math.floor(index / along) * PAWN_SIZE;
  if (side === "corner") return { x: x + w / 2 + slide, y: y + 0.7 + PAWN_SIZE / 2 + row * CORNER_ROW };
  const depth = PAWN_SIZE / 2 - PAWN_OVERLAP + row;
  if (side === "left") return { x: x + w + depth, y: y + h / 2 + slide };
  if (side === "right") return { x: x - depth, y: y + h / 2 + slide };
  return { x: x + w / 2 + slide, y: side === "top" ? y + h + depth : y - depth };
}

export function deedRows(id: number): { label: string; value: string }[] {
  const property = propertyAt(id);
  const mortgage = { label: "Hipoteca", value: money(mortgageValue(id)) };
  if (property.kind === "terminal") {
    return [
      ...TERMINAL_RENT.map((rent, i) => ({ label: `Com ${i + 1} ${i ? "terminais" : "terminal"}`, value: money(rent) })),
      mortgage,
    ];
  }
  if (property.kind === "utility") {
    return [
      { label: "Com 1 serviço", value: `${UTILITY_FACTOR[0]} x os dados` },
      { label: "Com 2 serviços", value: `${UTILITY_FACTOR[1]} x os dados` },
      mortgage,
    ];
  }
  const rent = (percent: number) => money((property.price * percent) / 100);
  const [bare, ...built] = LOT_RENT_PERCENT;
  return [
    { label: "Sem construção", value: rent(bare) },
    { label: "Grupo completo", value: rent(GROUP_RENT_PERCENT) },
    ...built.map((percent, i) => ({
      label: i + 1 === HOTEL ? "Hotel" : `${i + 1} casa${i ? "s" : ""}`,
      value: rent(percent),
    })),
    { label: "Cada construção", value: money(levelCost(id)) },
    mortgage,
  ];
}

export interface GroupChip {
  /** A property of the group, for its color and name. */
  id: number;
  owned: number;
  complete: boolean;
}

/** One chip for each color (or terminals, or utilities) where the player has something. */
export function groupChips(properties: readonly PropertyInfo[], playerId: string): GroupChip[] {
  const mine = new Set(properties.filter((p) => p.ownerId === playerId).map((p) => p.id));
  const seen = new Set<number>();
  const chips: GroupChip[] = [];
  for (const { id } of PROPERTIES) {
    if (seen.has(id)) continue;
    const group = siblings(id);
    group.forEach((p) => seen.add(p.id));
    const owned = group.filter((p) => mine.has(p.id)).length;
    if (owned > 0) chips.push({ id, owned, complete: owned === group.length });
  }
  return chips;
}

export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
