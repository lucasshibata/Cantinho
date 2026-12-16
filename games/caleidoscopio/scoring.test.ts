import { describe, expect, it } from "vitest";
import { boardWith } from "./test-helpers";
import {
  completeColors,
  completeColumns,
  completeRows,
  endBonus,
  floorPenalty,
  penaltyForAdding,
  placementPoints,
  rankBoards,
} from "./scoring";

const all = Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (_, c) => [r, c] as const)).flat();

describe("caleidoscopio scoring", () => {
  it("an isolated stone scores 1", () => {
    expect(placementPoints(boardWith().wall, 2, 2)).toBe(1);
    expect(placementPoints(boardWith([[0, 0]]).wall, 2, 2)).toBe(1);
  });

  it("a stone joining a row of 2 scores 3 (and 2 in a column)", () => {
    expect(placementPoints(boardWith([[0, 0], [0, 1]]).wall, 0, 2)).toBe(3);
    expect(placementPoints(boardWith([[0, 3]]).wall, 1, 3)).toBe(2);
  });

  it("joins both ways: a cross of 3 + 3 scores 6", () => {
    const wall = boardWith([[2, 1], [2, 3], [1, 2], [3, 2]]).wall;
    expect(placementPoints(wall, 2, 2)).toBe(6);
  });

  it("a gap breaks the chain", () => {
    expect(placementPoints(boardWith([[0, 0], [0, 2], [0, 3]]).wall, 0, 4)).toBe(3);
    expect(placementPoints(boardWith([[0, 0]]).wall, 0, 2)).toBe(1);
  });

  it("floor penalties follow the slots and ignore items past them", () => {
    expect(floorPenalty([])).toBe(0);
    expect(floorPenalty(["marker", "red", "red"])).toBe(-4);
    expect(floorPenalty(["red", "red", "red", "red", "red", "red", "red"])).toBe(-14);
    expect(penaltyForAdding(5, 4)).toBe(-6);
    expect(penaltyForAdding(7, 3)).toBe(0);
  });

  it("counts rows, columns and colors and gives the end bonus", () => {
    const board = boardWith(all);
    expect([completeRows(board.wall), completeColumns(board.wall), completeColors(board.wall)]).toEqual([5, 5, 5]);
    expect(endBonus(board)).toMatchObject({ rows: 5, columns: 5, colors: 5, bonus: 10 + 35 + 50 });
    const row = boardWith([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
    expect(endBonus(row)).toMatchObject({ rows: 1, columns: 0, colors: 0, bonus: 2 });
    const column = boardWith([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]);
    expect(endBonus(column)).toMatchObject({ rows: 0, columns: 1, bonus: 7 });
  });

  it("ranks by final score, then complete rows, sharing equal positions", () => {
    const a = { ...boardWith([[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]), score: 20 }; // 22, 1 row
    const b = { ...boardWith(), score: 22 }; // 22, 0 rows
    const c = { ...boardWith(), score: 22 }; // 22, 0 rows
    const d = { ...boardWith(), score: 5 };
    const ranked = rankBoards([
      { playerId: "b", board: b },
      { playerId: "d", board: d },
      { playerId: "a", board: a },
      { playerId: "c", board: c },
    ]);
    expect(ranked.map((l) => [l.playerId, l.position])).toEqual([["a", 1], ["b", 2], ["c", 2], ["d", 4]]);
  });
});
