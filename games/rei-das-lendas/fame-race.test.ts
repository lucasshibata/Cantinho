import { describe, expect, it } from "vitest";
import { WIN_FAME } from "./constants";
import { fameFill, isNearWin } from "./fame-race";

describe("fame columns", () => {
  it("fills in proportion to the goal and never overflows", () => {
    expect(fameFill(0)).toBe(0);
    expect(fameFill(WIN_FAME / 2)).toBe(0.5);
    expect(fameFill(WIN_FAME)).toBe(1);
    expect(fameFill(WIN_FAME + 4)).toBe(1);
  });

  it("turns golden in the last quarter", () => {
    expect(isNearWin(WIN_FAME * 0.75 - 1)).toBe(false);
    expect(isNearWin(WIN_FAME * 0.75)).toBe(true);
  });
});
