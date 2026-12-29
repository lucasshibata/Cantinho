import { describe, expect, it } from "vitest";
import { playMatch } from "./fuzz-helpers";

describe("random matches", () => {
  it("keep the rules to the end", { timeout: 60_000 }, () => {
    for (let seed = 3; seed <= 30; seed += 3) expect(playMatch(seed).result).not.toBeNull();
  });

});
