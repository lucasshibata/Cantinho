/*
 * Geometry of the TV table, in `em` of the arena box (pure, tested). Angles are screen angles
 * (y grows downwards), so a growing angle goes clockwise; 90 degrees is the bottom.
 */

export const ARENA_W = 86;
export const ARENA_H = 48;
export const CENTER = { x: ARENA_W / 2, y: 25.5 } as const;

/** Ellipse the seats sit on, and the one of a dealer button left on an empty seat. */
export const SEAT_ORBIT = { rx: 34, ry: 17.5 } as const;
export const MARK_ORBIT = { rx: 25, ry: 12.5 } as const;
/** Box of a seat, and half of the chips of a bet (to keep one outside the other). */
export const SEAT_BOX = { w: 16, h: 10 } as const;
const BET = { w: 3.8, h: 1.3 } as const;

const BOTTOM = 90;

export interface Spot {
  x: number;
  y: number;
}

export function spotAt(angle: number, orbit: { rx: number; ry: number }): Spot {
  const radians = (angle * Math.PI) / 180;
  return { x: CENTER.x + orbit.rx * Math.cos(radians), y: CENTER.y + orbit.ry * Math.sin(radians) };
}

/** Where the bet of a seat goes: from the seat towards the center, just out of its box. */
export function betSpot(seat: Spot): Spot {
  const dx = CENTER.x - seat.x;
  const dy = CENTER.y - seat.y;
  const halfH = SEAT_BOX.h / 2;
  const clearX = dx === 0 ? Infinity : (SEAT_BOX.w / 2 + BET.w) / Math.abs(dx);
  const clearY = dy === 0 ? Infinity : (halfH + BET.h) / Math.abs(dy);
  const t = Math.min(clearX, clearY, 1);
  return { x: seat.x + dx * t, y: seat.y + dy * t };
}

/**
 * The occupied seats spread evenly around the oval, clockwise by seat index, the lowest one at
 * the bottom. Angle of each seat by its index.
 */
export function seatAngles(occupied: readonly number[]): Map<number, number> {
  const ordered = [...occupied].sort((a, b) => a - b);
  return new Map(ordered.map((seat, i) => [seat, BOTTOM + (i * 360) / ordered.length]));
}

/**
 * Angle of any seat index, occupied or not: an empty one (dead button, dead small blind) falls
 * halfway between its occupied neighbours. Null with nobody at the table.
 */
export function angleOfSeat(seat: number, angles: ReadonlyMap<number, number>): number | null {
  const own = angles.get(seat);
  if (own !== undefined) return own;
  const seats = [...angles.keys()].sort((a, b) => a - b);
  const before = seats.filter((s) => s < seat).at(-1) ?? seats.at(-1);
  if (before === undefined) return null;
  const after = seats.find((s) => s > seat) ?? seats[0] ?? before;
  const from = angles.get(before) ?? BOTTOM;
  const gap = ((angles.get(after) ?? from) - from + 360) % 360 || 360;
  return (from + gap / 2) % 360;
}

/** Order in which each seat gets its cards: clockwise from the left of the button. */
export function dealOrder(occupied: readonly number[], buttonSeat: number | null): number[] {
  const ordered = [...occupied].sort((a, b) => a - b);
  if (buttonSeat === null) return ordered;
  return [...ordered.filter((s) => s > buttonSeat), ...ordered.filter((s) => s <= buttonSeat)];
}
