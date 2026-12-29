import { describe, expect, it } from "vitest";
import { BOARD_SIZE, CORNERS } from "./board";
import { BOARD_HEIGHT, PAWN_SIZE, deedRows, groupChips, nameSize, pawnSpot, spaceRect } from "./host-logic";

describe("board geometry", () => {
  it("starts at the bottom left and goes clockwise", () => {
    expect(spaceRect(0).x).toBe(0);
    expect(spaceRect(0).y).toBeGreaterThan(BOARD_HEIGHT * 0.8);
    expect(spaceRect(7)).toMatchObject({ x: 0, y: 0 });
    expect(spaceRect(20).x).toBeGreaterThan(80);
    expect(spaceRect(20).y).toBe(0);
    expect(spaceRect(27).x).toBeGreaterThan(80);
    expect(spaceRect(27).y).toBeGreaterThan(BOARD_HEIGHT * 0.8);
    expect(spaceRect(39).x).toBeCloseTo(spaceRect(8).x);
  });

  it("has square corners and every other space of the same size", () => {
    for (let position = 0; position < BOARD_SIZE; position++) {
      const { w, h, side } = spaceRect(position);
      expect(side === "corner").toBe(CORNERS.some((corner) => corner === position));
      if (side === "corner") expect(w).toBeCloseTo(h);
      else expect(Math.max(w, h) / Math.min(w, h)).toBeCloseTo(1.5);
      expect(Math.max(w, h)).toBeCloseTo(10);
    }
  });

  it("fills the rectangle", () => {
    const right = spaceRect(20);
    const bottom = spaceRect(0);
    expect(right.x + right.w).toBeCloseTo(100);
    expect(bottom.y + bottom.h).toBeCloseTo(BOARD_HEIGHT);
  });

  it("keeps 8 pawns apart and on the board in any space", () => {
    for (let space = 0; space < BOARD_SIZE; space++) {
      const spots = Array.from({ length: 8 }, (_, i) => pawnSpot(space, i, 8));
      for (const [i, a] of spots.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(PAWN_SIZE / 2 - 0.01);
        expect(a.y).toBeLessThanOrEqual(BOARD_HEIGHT - PAWN_SIZE / 2 + 0.01);
        for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(PAWN_SIZE * 0.65);
      }
    }
  });

  it("keeps the pawns off the names", () => {
    for (let position = 0; position < BOARD_SIZE; position++) {
      const cell = spaceRect(position);
      if (cell.side === "corner") continue;
      for (let count = 1; count <= 8; count++) {
        for (let i = 0; i < count; i++) {
          const { x, y } = pawnSpot(position, i, count);
          const overX = Math.min(x + PAWN_SIZE / 2, cell.x + cell.w) - Math.max(x - PAWN_SIZE / 2, cell.x);
          const overY = Math.min(y + PAWN_SIZE / 2, cell.y + cell.h) - Math.max(y - PAWN_SIZE / 2, cell.y);
          // The color strip is 1.8 wide.
          expect(Math.min(overX, overY)).toBeLessThan(1);
        }
      }
    }
  });
});

describe("names on the board", () => {
  it("shrinks only for a long word, and more when there is a frame", () => {
    expect(nameSize("Rua do Siri", true, false)).toBe(1.4);
    expect(nameSize("Avenida das Mangueiras", false, false)).toBeLessThan(1.28);
    expect(nameSize("Avenida das Mangueiras", true, false)).toBeLessThan(nameSize("Avenida das Mangueiras", false, false));
    expect(nameSize("Companhia de Telefone", false, true)).toBe(1.28);
  });
});

describe("panel and deed", () => {
  it("lists the rents of a lot of 200", () => {
    expect(deedRows(19).map((r) => r.value)).toEqual(["$20", "$40", "$100", "$300", "$600", "$800", "$1.000", "$100", "$100"]);
  });

  it("marks complete groups", () => {
    const owned = [1, 3, 5].map((id) => ({ id, ownerId: "a", level: 0, mortgaged: false, rent: 0 }));
    expect(groupChips(owned, "a")).toEqual([
      { id: 1, owned: 2, complete: true },
      { id: 5, owned: 1, complete: false },
    ]);
  });
});
