import { describe, expect, it } from "vitest";
import { freshEntries, manilhaOf, seatOffset } from "./host-logic";
import type { Card, LogEntry } from "./types";

const card = (rank: Card["rank"], suit: Card["suit"]): Card => ({
  id: `${rank}-${suit}`,
  rank,
  suit,
});

describe("seatOffset", () => {
  it("puts seat 0 at the bottom and goes clockwise", () => {
    expect(seatOffset(0, 4, 10, 5)).toMatchObject({ x: expect.closeTo(0), y: 5 });
    expect(seatOffset(1, 4, 10, 5)).toMatchObject({ x: -10, y: expect.closeTo(0) });
    expect(seatOffset(1, 2, 10, 5)).toMatchObject({ x: expect.closeTo(0), y: -5 });
  });
});

describe("manilhaOf", () => {
  it("follows the vira in Paulista", () => {
    expect(manilhaOf(card("Q", "diamonds"), "paulista", "Q")).toBe(1);
    expect(manilhaOf(card("Q", "clubs"), "paulista", "Q")).toBe(4);
    expect(manilhaOf(card("3", "clubs"), "paulista", "Q")).toBeNull();
  });

  it("is fixed in Mineiro", () => {
    expect(manilhaOf(card("4", "clubs"), "mineiro", null)).toBe(4);
    expect(manilhaOf(card("7", "diamonds"), "mineiro", null)).toBe(1);
    expect(manilhaOf(card("7", "spades"), "mineiro", null)).toBeNull();
  });
});

describe("freshEntries", () => {
  it("returns only what is newer", () => {
    const log: LogEntry[] = [1, 2, 3].map((seq) => ({
      seq,
      event: { type: "ran", playerId: "p-1" },
    }));
    expect(freshEntries(log, 2).map((l) => l.seq)).toEqual([3]);
    expect(freshEntries(log, 3)).toEqual([]);
  });
});
