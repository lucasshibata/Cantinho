import { describe, expect, it } from "vitest";
import { total } from "./bundle";
import { INVENTIONS, ORDERS } from "./cards";
import { BAZAAR, EDGES, ISLES, edgesOf } from "./map";

describe("map", () => {
  it("has 24 isles and 48 distinct edges", () => {
    expect(ISLES).toHaveLength(24);
    expect(new Set(EDGES.map((e) => e.id)).size).toBe(48);
  });
  it("links inner isles to the Bazar, the rings and the neighbours", () => {
    expect(edgesOf(BAZAAR)).toHaveLength(8);
    expect(edgesOf("i0-0")).toHaveLength(4);
    expect(edgesOf("i1-0")).toHaveLength(4);
    expect(edgesOf("i2-7")).toHaveLength(3);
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
