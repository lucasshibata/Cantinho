import { describe, expect, it } from "vitest";
import { playBots } from "./test-helpers";

describe("partidas só de bots, com tempo curto", () => {
  it("terminam sem quebrar nenhuma regra", () => {
    for (let seed = 1; seed <= 20; seed++) expect(playBots(seed, 10).phase).toBe("final");
  }, 30_000);
});
