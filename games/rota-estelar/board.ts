/**
 * Geometry of the board: a 15 x 15 cross walked clockwise. Shared by the rules and the screens.
 * A ship's `progress`: PLANET (-1) = not launched, 0 to 50 = orbit, 51 to 55 = tunnel, 56 = Portal.
 */
export const PLANET = -1;
export const LAST_ORBIT = 50;
export const PORTAL = 56;
export const ORBIT_SIZE = 52;
export const GRID = 15;

/** 0: top left, 1: top right, 2: bottom right, 3: bottom left (clockwise, the order of the turns). */
export type Position = 0 | 1 | 2 | 3;
export const POSITIONS: readonly Position[] = [0, 1, 2, 3];

/** [row, column] */
export type Cell = readonly [number, number];

/** Cells of a straight line, both ends included. */
function line([r1, c1]: Cell, [r2, c2]: Cell): Cell[] {
  const count = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  return Array.from({ length: count + 1 }, (_, i): Cell => [
    r1 + Math.sign(r2 - r1) * i,
    c1 + Math.sign(c2 - c1) * i,
  ]);
}

/** Squares 0 to 51. */
export const ORBIT: readonly Cell[] = [
  ...line([6, 1], [6, 5]),
  ...line([5, 6], [0, 6]),
  [0, 7],
  ...line([0, 8], [5, 8]),
  ...line([6, 9], [6, 14]),
  [7, 14],
  ...line([8, 14], [8, 9]),
  ...line([9, 8], [14, 8]),
  [14, 7],
  ...line([14, 6], [9, 6]),
  ...line([8, 5], [8, 0]),
  [7, 0],
  [6, 0],
];

/** Launch pad (orbit square) of each position. */
export const LAUNCH: Readonly<Record<Position, number>> = { 0: 0, 1: 13, 2: 26, 3: 39 };

/** Launch pads and space stations. */
export const SAFE: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const TUNNEL: Readonly<Record<Position, readonly Cell[]>> = {
  0: line([7, 1], [7, 5]),
  1: line([1, 7], [5, 7]),
  2: line([7, 13], [7, 9]),
  3: line([13, 7], [9, 7]),
};

/** Positions used by a table of 2, 3 or 4. */
export function positionsFor(players: number): readonly Position[] {
  return players <= 2 ? [0, 2] : POSITIONS.slice(0, players);
}

/** Orbit square of a ship, or null outside the orbit. */
export function orbitSquare(position: Position, progress: number): number | null {
  if (progress < 0 || progress > LAST_ORBIT) return null;
  return (LAUNCH[position] + progress) % ORBIT_SIZE;
}

/** Nobody is captured here (everywhere but the plain squares of the orbit). */
export function isSafe(position: Position, progress: number): boolean {
  const square = orbitSquare(position, progress);
  return square === null || SAFE.has(square);
}

/** Top left corner [row, column] of each 6 x 6 planet. */
export const PLANET_CORNER: Readonly<Record<Position, Cell>> = {
  0: [0, 0],
  1: [0, 9],
  2: [9, 9],
  3: [9, 0],
};

const PORTAL_SPOT: Readonly<Record<Position, Cell>> = {
  0: [7.5, 6.5],
  1: [6.5, 7.5],
  2: [7.5, 8.5],
  3: [8.5, 7.5],
};

/** Center of the place of a ship, in squares from the top left: `{ x: column, y: row }`. */
export function spotOf(position: Position, progress: number, ship: number): { x: number; y: number } {
  if (progress <= PLANET) {
    const [row, col] = PLANET_CORNER[position];
    return { x: col + (ship % 2 === 0 ? 2.1 : 3.9), y: row + (ship < 2 ? 2.1 : 3.9) };
  }
  if (progress >= PORTAL) {
    const [y, x] = PORTAL_SPOT[position];
    return { x, y };
  }
  const square = orbitSquare(position, progress);
  const cell = square === null ? TUNNEL[position][progress - LAST_ORBIT - 1] : ORBIT[square];
  const [row, col] = cell ?? [7, 7];
  return { x: col + 0.5, y: row + 0.5 };
}
