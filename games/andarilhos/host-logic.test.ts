import { describe, expect, it } from "vitest";
import { DESTINATION, INNS, MAX_PLAYERS } from "./config";
import { MAP_H, MAP_W, WORLD_W, cameraX, headline, nodeX, playOrder, spotAt, walkPosition, winnerTitle, type Spot } from "./host-logic";
import type { Outcome, SeatInfo } from "./types";

const positions = Array.from({ length: DESTINATION + 1 }, (_, i) => i);
const spotsOf = (position: number): Spot[] => Array.from({ length: MAX_PLAYERS }, (_, slot) => spotAt(position, slot, true, MAX_PLAYERS));
const overlap = (a: Spot, b: Spot) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && a.y - a.h < b.y && b.y - b.h < a.y;

const seat = (playerId: string, over: Partial<SeatInfo> = {}): SeatInfo => ({
  playerId,
  travelerId: "cook",
  position: 0,
  slot: 0,
  coins: 0,
  points: 0,
  itemIds: [],
  parts: { bamboo: 0, mountain: 0, sea: 0 },
  dishIds: [],
  mealSpent: 0,
  springs: 0,
  encounters: 0,
  offered: 0,
  awards: 0,
  removed: false,
  place: null,
  ...over,
});

describe("map layout", () => {
  it("keeps every piece inside the map", () => {
    for (const spot of positions.flatMap(spotsOf)) {
      expect(spot.x - spot.w / 2).toBeGreaterThanOrEqual(0);
      expect(spot.x + spot.w / 2).toBeLessThanOrEqual(WORLD_W);
      expect(spot.y - spot.h).toBeGreaterThanOrEqual(0);
      expect(spot.y).toBeLessThanOrEqual(MAP_H);
    }
  });

  it("never overlaps the pieces of neighbour positions", () => {
    for (const position of positions.slice(1)) {
      for (const a of spotsOf(position - 1)) for (const b of spotsOf(position)) expect(overlap(a, b)).toBe(false);
    }
  });

  it("puts slot 0 ahead of the others", () => {
    expect(spotAt(2, 0, true, 5).x).toBeGreaterThan(spotAt(2, 1, true, 5).x);
    expect(spotAt(0, 0, false, 5).x).toBeGreaterThan(spotAt(0, 4, false, 5).x);
  });

  it("clamps the camera and keeps the next inn on screen", () => {
    expect(cameraX(0)).toBe(0);
    expect(cameraX(DESTINATION)).toBe(WORLD_W - MAP_W);
    for (const position of positions.slice(0, -1)) {
      const inn = INNS.find((i) => i > position) ?? DESTINATION;
      const left = cameraX(position);
      expect(nodeX(position)).toBeGreaterThan(left);
      expect(nodeX(inn)).toBeLessThanOrEqual(left + MAP_W);
    }
  });

  it("walks one space at a time up to the destination", () => {
    const walk = { from: 3, to: 6 };
    expect([0, 1, 3, 9].map((step) => walkPosition(walk, step))).toEqual([3, 4, 6, 6]);
  });
});

describe("texts", () => {
  it("orders by who plays next", () => {
    const seats = [seat("a", { position: 4 }), seat("b", { position: 2 }), seat("c", { position: 2, slot: 1 }), seat("d", { removed: true })];
    expect(playOrder(seats).map((s) => s.playerId)).toEqual(["b", "c", "a", "d"]);
    const inn = INNS[0] ?? 0;
    expect(playOrder([seat("a", { position: inn }), seat("b", { position: inn, slot: 1 })]).map((s) => s.playerId)).toEqual(["b", "a"]);
  });

  it("names one winner or a tie", () => {
    const nameOf = (id: string) => id.toUpperCase();
    expect(winnerTitle([seat("a", { place: 1 }), seat("b", { place: 2 })], nameOf)).toBe("A venceu a viagem!");
    expect(winnerTitle([seat("a", { place: 1 }), seat("b", { place: 1 })], nameOf)).toBe("Empate entre A e B!");
  });

  it("describes a stop", () => {
    const outcome = { kind: "sea", part: { view: "sea", part: 2 }, itemIds: [], offered: 0 } as unknown as Outcome;
    expect(headline(outcome)).toBe("Parte 2 de 5 revelada");
    expect(headline({ ...outcome, kind: "market", part: null })).toBe("Saiu sem comprar");
  });
});
