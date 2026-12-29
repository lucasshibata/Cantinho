import { describe, expect, it } from "vitest";
import { playMatch } from "./fuzz-helpers";

describe("random matches", () => {
  it("keep the rules to the end", { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 30; seed += 3) expect(playMatch(seed).result).not.toBeNull();
  });

  it("criterion 14: the same seed and the same actions give the same match", () => {
    for (const seed of [2, 5]) expect(playMatch(seed, false)).toEqual(playMatch(seed, false));
  });
});
