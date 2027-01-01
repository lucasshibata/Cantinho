import { describe, expect, it } from "vitest";
import { CENTER_BOX, SEAT_BOX, STAGE, linkBetween, seatSpots, type Spot } from "./host-layout";

interface Size {
  w: number;
  h: number;
}

const overlap = (a: Spot, as: Size, b: Spot, bs: Size) =>
  Math.abs(a.x - b.x) < (as.w + bs.w) / 2 && Math.abs(a.y - b.y) < (as.h + bs.h) / 2;

const CENTER = { x: STAGE.w / 2, y: STAGE.h / 2 };

describe("porto-sino table layout", () => {
  it.each([2, 3, 4, 5, 6])("keeps %i seats inside the stage, apart and off the center", (count) => {
    const spots = seatSpots(count);
    expect(spots).toHaveLength(count);
    for (const [i, a] of spots.entries()) {
      expect(a.x - SEAT_BOX.w / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + SEAT_BOX.w / 2).toBeLessThanOrEqual(STAGE.w);
      expect(a.y - SEAT_BOX.h / 2).toBeGreaterThanOrEqual(0);
      expect(a.y + SEAT_BOX.h / 2).toBeLessThanOrEqual(STAGE.h);
      expect(overlap(a, SEAT_BOX, CENTER, CENTER_BOX)).toBe(false);
      for (const b of spots.slice(i + 1)) expect(overlap(a, SEAT_BOX, b, SEAT_BOX)).toBe(false);
    }
  });

  it("starts the arrow and ends it at the edges of the seats", () => {
    const link = linkBetween({ x: 31, y: 44 }, { x: 31, y: 6 });
    expect(link.from).toEqual({ x: 31, y: 38.5 });
    expect(link.to).toEqual({ x: 31, y: 11.5 });
  });
});
