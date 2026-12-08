import { describe, expect, it } from "vitest";
import { buildScoreEntries, sanitizePoints } from "./scoring";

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
