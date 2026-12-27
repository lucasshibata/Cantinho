import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { total } from "./bundle";
import { INVENTIONS, ORDERS } from "./cards";
import { MAP_HALF, mapOf } from "./map";
import { pips } from "./network";
import { drawIsles } from "./rules";

describe.each([
  ["small", 23, 28, 4],
  ["large", 31, 42, 6],
] as const)("%s map", (size, isles, clouds, seats) => {
  const map = mapOf(size);

  it("has only clouds that touch exactly 3 isles", () => {
    expect(map.isles).toHaveLength(isles);
    expect(map.clouds).toHaveLength(clouds);
    for (const c of map.clouds) expect(new Set(c.isles).size).toBe(3);
  });

  it("links neighbour clouds in one connected network", () => {
    const seen = new Set(["c0"]);
    for (const id of seen) for (const n of map.cloud(id)?.neighbours ?? []) seen.add(n);
    expect(seen.size).toBe(clouds);
    for (const e of map.edges) expect(map.cloud(e.a)?.neighbours).toContain(e.b);
  });

  it("has the cave in the exact center", () => {
    expect(map.isle(map.lairId)?.x).toBeCloseTo(0);
    expect(map.isle(map.lairId)?.y).toBeCloseTo(0);
  });

  it("always has room for the 2 starting bases of every seat, however badly placed", () => {
    const random = seededRandom(1);
    for (let i = 0; i < 2000; i++) {
      const free = new Set(map.clouds.map((c) => c.id));
      const lost = (id: string) =>
        (map.cloud(id)?.neighbours ?? []).filter((n) => free.has(n)).length;
      let placed = 0;
      while (free.size > 0) {
        // The cloud that spoils the most neighbours, among a few.
        const some = Array.from(
          { length: 4 },
          () => [...free][Math.floor(random() * free.size)] as string,
        );
        const id = some.reduce((a, b) => (lost(b) > lost(a) ? b : a));
        for (const gone of [id, ...(map.cloud(id)?.neighbours ?? [])]) free.delete(gone);
        placed += 1;
      }
      expect(placed).toBeGreaterThanOrEqual(seats * 2);
    }
  });

  it("fits the drawing area", () => {
    for (const i of map.isles) {
      expect(Math.abs(i.x) + map.hexRadius * 0.87).toBeLessThanOrEqual(MAP_HALF);
      expect(Math.abs(i.y) + map.hexRadius).toBeLessThanOrEqual(MAP_HALF);
    }
  });

  it("draws numbers from 2 to 12 without 7, and no 6 or 8 side by side", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const drawn = drawIsles(size, seededRandom(seed));
      expect(drawn[map.lairId]).toEqual({ resource: null, number: null });
      const strong = (id: string) => pips(drawn[id]?.number ?? null) === 5;
      for (const i of map.isles) {
        if (i.id === map.lairId) continue;
        const number = drawn[i.id]?.number ?? 0;
        expect(number >= 2 && number <= 12 && number !== 7).toBe(true);
        if (strong(i.id)) expect(i.neighbours.some(strong)).toBe(false);
      }
    }
  });
});

describe("cards", () => {
  it("has 24 orders of 3 to 6 resources and 20 inventions", () => {
    expect(new Set(ORDERS.map((o) => o.id)).size).toBe(24);
    for (const o of ORDERS) {
      expect(total(o.cost)).toBeGreaterThanOrEqual(3);
      expect(total(o.cost)).toBeLessThanOrEqual(6);
    }
    expect(new Set(INVENTIONS.map((c) => c.id)).size).toBe(20);
  });
});
