import { describe, expect, it } from "vitest";
import { playBots } from "./test-helpers";

describe("partidas só de bots, longas", () => {
  it("de 60 minutos terminam", () => {
    for (let seed = 21; seed <= 32; seed++) expect(playBots(seed, 60).phase).toBe("final");
  }, 30_000);
});
