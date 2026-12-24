import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { championOf, drawBracket, lostInRound, nextMatch, setWinner, stageName } from "./bracket";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("drawBracket", () => {
  it("seats everybody once and has a single champion after n - 1 fights, from 3 to 12 players", () => {
    for (let n = 3; n <= 12; n++) {
      for (let seed = 1; seed <= 20; seed++) {
        const random = seededRandom(seed);
        const bracket = drawBracket(ids(n), random);
        const seated = (bracket[0] ?? []).flatMap((m) => [m.a, m.b]).filter((id) => id !== null);
        expect([...seated].sort()).toEqual(ids(n).sort());
        let fights = 0;
        for (let ref = nextMatch(bracket); ref; ref = nextMatch(bracket)) {
          const m = bracket[ref.round]?.[ref.index];
          const winner = random() < 0.5 ? m?.a : m?.b;
          if (!winner) throw new Error("empty seat");
          setWinner(bracket, ref, winner, [2, 0]);
          fights++;
        }
        expect(fights).toBe(n - 1);
        const champion = championOf(bracket);
        expect(ids(n).filter((id) => lostInRound(bracket, id) === null)).toEqual([champion]);
      }
    }
  });

  it("draws different brackets", () => {
    const first = (seed: number) => JSON.stringify(drawBracket(ids(8), seededRandom(seed)));
    expect(first(1)).not.toBe(first(2));
  });

  it("names the stages from the final back", () => {
    expect([0, 1, 2].map((r) => stageName(r, 3))).toEqual(["Quartas de final", "Semifinal", "Final"]);
  });
});
