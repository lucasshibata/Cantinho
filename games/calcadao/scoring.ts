import { BONUS_COLUMN, BONUS_COLOR, BONUS_ROW, FLOOR_PENALTIES, FLOOR_SLOTS } from "./constants";
import {
  BOARD_SIZE,
  COLORS,
  wallColor,
  type Board,
  type EndBonusLine,
  type FloorItem,
  type State,
} from "./types";

const range = [0, 1, 2, 3, 4] as const;

/** Seats still in the match, in turn order. */
export function activeSeatIds(state: Pick<State, "seatIds" | "removedIds">): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
}

function filled(wall: boolean[][], row: number, col: number): boolean {
  return wall[row]?.[col] === true;
}

/**
 * Points of laying a stone on (row, col), counting the cell as occupied: the stones joined on the
 * row (h) and on the column (v), both counting the new one. Both > 1: h + v; one > 1: that one; alone: 1.
 */
export function placementPoints(wall: boolean[][], row: number, col: number): number {
  let h = 1;
  for (let c = col - 1; c >= 0 && filled(wall, row, c); c--) h++;
  for (let c = col + 1; c < BOARD_SIZE && filled(wall, row, c); c++) h++;
  let v = 1;
  for (let r = row - 1; r >= 0 && filled(wall, r, col); r--) v++;
  for (let r = row + 1; r < BOARD_SIZE && filled(wall, r, col); r++) v++;
  if (h > 1 && v > 1) return h + v;
  if (h > 1) return h;
  if (v > 1) return v;
  return 1;
}

/** Sum of the penalties of the occupied floor slots (0 or negative). */
export function floorPenalty(floor: readonly FloorItem[]): number {
  let total = 0;
  for (let i = 0; i < Math.min(floor.length, FLOOR_SLOTS); i++) total += FLOOR_PENALTIES[i] ?? 0;
  return total;
}

/** Extra penalty of adding `n` items to a floor that already has `length` items (items beyond the slots are free). */
export function penaltyForAdding(length: number, n: number): number {
  let total = 0;
  for (let i = length; i < Math.min(length + n, FLOOR_SLOTS); i++) total += FLOOR_PENALTIES[i] ?? 0;
  return total;
}

export function completeRows(wall: boolean[][]): number {
  return range.filter((r) => range.every((c) => filled(wall, r, c))).length;
}

export function completeColumns(wall: boolean[][]): number {
  return range.filter((c) => range.every((r) => filled(wall, r, c))).length;
}

/** Colors whose 5 stones are all on the wall. */
export function completeColors(wall: boolean[][]): number {
  return COLORS.filter((color) =>
    range.every((r) => range.some((c) => wallColor(r, c) === color && filled(wall, r, c))),
  ).length;
}

export function endBonus(board: Board): {
  rows: number;
  columns: number;
  colors: number;
  bonus: number;
} {
  const rows = completeRows(board.wall);
  const columns = completeColumns(board.wall);
  const colors = completeColors(board.wall);
  return {
    rows,
    columns,
    colors,
    bonus: rows * BONUS_ROW + columns * BONUS_COLUMN + colors * BONUS_COLOR,
  };
}

/** Best first: higher final score, then more complete rows; equal on both shares the position. */
export function rankBoards(
  entries: readonly { playerId: string; board: Board }[],
): EndBonusLine[] {
  const lines = entries.map(({ playerId, board }) => {
    const b = endBonus(board);
    return { playerId, ...b, finalScore: board.score + b.bonus, position: 0 };
  });
  lines.sort((a, b) => b.finalScore - a.finalScore || b.rows - a.rows);
  lines.forEach((line, i) => {
    const prev = lines[i - 1];
    line.position =
      prev && prev.finalScore === line.finalScore && prev.rows === line.rows ? prev.position : i + 1;
  });
  return lines;
}
