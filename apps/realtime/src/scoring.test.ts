import { describe, expect, it } from "vitest";
import { buildScoreEntries, roomPoints, sanitizePoints } from "./scoring";

describe("roomPoints", () => {
  it("gives the same points for the same place, whatever the scale of the game", () => {
    expect(roomPoints({ a: 300, b: 120, c: 90 })).toEqual({ a: 100, b: 60, c: 40 });
    expect(roomPoints({ a: 3, b: 2, c: 1 })).toEqual({ a: 100, b: 60, c: 40 });
  });

  it("splits the places between tied players", () => {
    expect(roomPoints({ a: 5, b: 5, c: 1 })).toEqual({ a: 80, b: 80, c: 40 });
  });

  it("gives nothing for no score, and the last value to every place past the list", () => {
    expect(roomPoints({ a: 3, b: 0, c: -2, d: Number.NaN })).toEqual({ a: 100, b: 0, c: 0, d: 0 });
    const many = roomPoints(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`p${i}`, 12 - i])));
    expect([many["p5"], many["p6"], many["p11"]]).toEqual([10, 10, 10]);
  });
});

describe("buildScoreEntries", () => {
  const players = [
    { id: "a", score: 10 },
    { id: "b", score: 0 },
    { id: "c", score: 5 },
  ];

  it("adds gained points to totals and ranks by total", () => {
    const entries = buildScoreEntries(players, { a: 1, b: 20, c: 0 });
    expect(entries).toEqual([
      { playerId: "b", gained: 20, total: 20, rank: 1 },
      { playerId: "a", gained: 1, total: 11, rank: 2 },
      { playerId: "c", gained: 0, total: 5, rank: 3 },
    ]);
  });

  it("gives tied players the same rank and skips the next one", () => {
    const entries = buildScoreEntries(
      [
        { id: "a", score: 0 },
        { id: "b", score: 0 },
        { id: "c", score: 0 },
      ],
      { a: 5, b: 5, c: 1 },
    );
    expect(entries.map((e) => e.rank)).toEqual([1, 1, 3]);
  });

  it("treats missing players as zero and ignores unknown ids", () => {
    const entries = buildScoreEntries(players, { ghost: 99 });
    expect(entries.find((e) => e.playerId === "a")?.gained).toBe(0);
    expect(entries).toHaveLength(3);
  });

  it("does not mutate players and sanitizes bad numbers", () => {
    const entries = buildScoreEntries(players, { a: Number.NaN, b: Infinity, c: 2.6 });
    expect(players[0]?.score).toBe(10);
    expect(entries.find((e) => e.playerId === "c")?.gained).toBe(3);
    expect(sanitizePoints("5")).toBe(0);
  });
});
