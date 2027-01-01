/*
 * Geometry of the TV, in `em` of the arena box (pure, tested). The arena is history | stage |
 * guide; the stage holds the seats around the center box. Stage coordinates, y grows downwards.
 */

export const ARENA_W = 106;
export const ARENA_H = 50;
export const SIDE_W = 20;
export const STAGE = { w: ARENA_W - 2 * SIDE_W, h: ARENA_H } as const;
export const SEAT_BOX = { w: 15, h: 11 } as const;
export const CENTER_BOX = { w: 30, h: 23 } as const;

export interface Spot {
  x: number;
  y: number;
}

const SIDE = 24.5;
const END = 19;

const BOTTOM: Spot = { x: 0, y: END };
const TOP: Spot = { x: 0, y: -END };
const LEFT: Spot = { x: -SIDE, y: 0 };
const RIGHT: Spot = { x: SIDE, y: 0 };
const LOW_LEFT: Spot = { x: -SIDE, y: 8 };
const HIGH_LEFT: Spot = { x: -SIDE, y: -8 };
const HIGH_RIGHT: Spot = { x: SIDE, y: -8 };
const LOW_RIGHT: Spot = { x: SIDE, y: 8 };

/** Offsets from the center of the stage, clockwise from the bottom, by number of seats. */
const RINGS: Readonly<Record<number, readonly Spot[]>> = {
  1: [BOTTOM],
  2: [BOTTOM, TOP],
  3: [BOTTOM, HIGH_LEFT, HIGH_RIGHT],
  4: [BOTTOM, LEFT, TOP, RIGHT],
  5: [BOTTOM, LOW_LEFT, HIGH_LEFT, HIGH_RIGHT, LOW_RIGHT],
  6: [BOTTOM, LOW_LEFT, HIGH_LEFT, TOP, HIGH_RIGHT, LOW_RIGHT],
};

/** Center of each seat, in turn order (2 to 6 players). */
export function seatSpots(count: number): Spot[] {
  const ring = RINGS[count] ?? [];
  return ring.map(({ x, y }) => ({ x: STAGE.w / 2 + x, y: STAGE.h / 2 + y }));
}

/** The stretch between two seats that is outside both of their boxes: where the arrow goes. */
export function linkBetween(from: Spot, to: Spot): { from: Spot; to: Spot } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const clearX = dx === 0 ? Infinity : SEAT_BOX.w / 2 / Math.abs(dx);
  const clearY = dy === 0 ? Infinity : SEAT_BOX.h / 2 / Math.abs(dy);
  const t = Math.min(clearX, clearY, 0.5);
  return {
    from: { x: from.x + dx * t, y: from.y + dy * t },
    to: { x: to.x - dx * t, y: to.y - dy * t },
  };
}

/** Triangle of the arrow head, its tip on `to`. */
export function arrowHead(from: Spot, to: Spot, size: number): Spot[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  const base = { x: to.x - ux * size, y: to.y - uy * size };
  const half = size * 0.6;
  return [to, { x: base.x - uy * half, y: base.y + ux * half }, { x: base.x + uy * half, y: base.y - ux * half }];
}
