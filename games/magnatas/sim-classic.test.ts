import { describe, expect, it } from "vitest";
import { playBots } from "./test-helpers";

describe("partidas só de bots, no clássico", () => {
  it("jogam horas sem travar, e há falências", () => {
    let finished = 0;
    let bankrupt = 0;
    for (let seed = 33; seed <= 40; seed++) {
      const state = playBots(seed, null);
      if (state.phase === "final") finished++;
      bankrupt += state.seats.filter((s) => s.out === "bankrupt").length;
    }
    console.log(`classic: ${finished}/8 finished, ${bankrupt} bankruptcies`);
    expect(bankrupt).toBeGreaterThan(0);
  }, 40_000);
});
