import { describe, expect, it } from "vitest";
import { secureRandom } from "./secure-random";

describe("secureRandom", () => {
  it("stays in [0, 1) and spreads evenly", () => {
    const buckets = new Array<number>(10).fill(0);
    for (let i = 0; i < 20_000; i++) {
      const value = secureRandom();
      expect(value >= 0 && value < 1).toBe(true);
      const bucket = Math.floor(value * 10);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    }
    for (const count of buckets) expect(Math.abs(count - 2_000)).toBeLessThan(400);
  });
});
