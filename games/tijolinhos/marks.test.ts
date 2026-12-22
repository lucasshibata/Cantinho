import { describe, expect, it } from "vitest";
import { MAX_SEATS } from "./constants";
import { SEAT_COLORS, tileMarks } from "./marks";

const view = {
  seats: [{ playerId: "a" }, { playerId: "b" }, { playerId: "c" }],
  turn: { playerId: "a", placedTileIds: ["r1a"], movedTileIds: ["r2a"] },
  marks: [
    { tileId: "r2a", playerId: "b", kind: "placed" as const },
    { tileId: "r3a", playerId: "c", kind: "moved" as const },
  ],
};

describe("tileMarks", () => {
  it("has one color per seat", () => {
    expect(new Set(SEAT_COLORS).size).toBe(MAX_SEATS);
  });

  it("shows the live draft over the last turns", () => {
    const marks = tileMarks(view);
    expect(marks.get("r1a")).toEqual({ color: SEAT_COLORS[0], kind: "placed" });
    expect(marks.get("r2a")).toEqual({ color: SEAT_COLORS[0], kind: "moved" });
    expect(marks.get("r3a")).toEqual({ color: SEAT_COLORS[2], kind: "moved" });
  });

  it("leaves my own draft out on my phone", () => {
    const marks = tileMarks(view, "a");
    expect(marks.has("r1a")).toBe(false);
    expect(marks.get("r2a")).toEqual({ color: SEAT_COLORS[1], kind: "placed" });
  });
});
