import { describe, expect, it } from "vitest";
import { BOARD_SIZE } from "./board";
import { BOARD_HEIGHT, PAWN_SIZE, cueFor, deedRows, groupChips, pawnSpot, spaceRect, type SoundSnapshot } from "./host-logic";

describe("board geometry", () => {
  it("starts at the bottom left and goes clockwise", () => {
    expect(spaceRect(0).x).toBe(0);
    expect(spaceRect(0).y).toBeGreaterThan(BOARD_HEIGHT * 0.8);
    expect(spaceRect(10)).toMatchObject({ x: 0, y: 0 });
    expect(spaceRect(20).x).toBeGreaterThan(80);
    expect(spaceRect(20).y).toBe(0);
    expect(spaceRect(30).x).toBeGreaterThan(80);
    expect(spaceRect(30).y).toBeGreaterThan(BOARD_HEIGHT * 0.8);
    expect(spaceRect(39).x).toBeCloseTo(spaceRect(11).x);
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

describe("sounds", () => {
  const base: SoundSnapshot = { logSeq: 1, rollSeq: 1, turnId: "a", phase: "free", price: 0 };

  it("plays one cue for each change and nothing when nothing changed", () => {
    expect(cueFor(base, base, [])).toBeNull();
    expect(cueFor(base, { ...base, rollSeq: 2, turnId: "b" }, [])).toBe("roll");
    expect(cueFor(base, { ...base, logSeq: 2, turnId: "b" }, [{ type: "salary", playerId: "a", seq: 2 }])).toBe("coin");
    expect(cueFor(base, { ...base, turnId: "b" }, [])).toBe("turn");
    expect(cueFor(base, { ...base, phase: "final" }, [])).toBe("win");
  });
});
