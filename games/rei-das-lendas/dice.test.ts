/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known monsters */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { countFaces, numberFame, previewDice, rollFace } from "./dice";
import { newState, setDice } from "./test-helpers";
import { startFirstTurn } from "./rules";
import { FACES, type Face } from "./types";

describe("dice", () => {
  it("rollFace covers every face and only valid ones", () => {
    const random = seededRandom(5);
    const seen = new Set<Face>();
    for (let i = 0; i < 200; i++) seen.add(rollFace(random));
    expect([...seen].sort()).toEqual([...FACES].sort());
    expect(rollFace(() => 0.999999)).toBe("energy");
    expect(rollFace(() => 0)).toBe("1");
  });

  it("countFaces counts each face", () => {
    expect(countFaces(["1", "1", "smash", "heart", "energy", "energy"])).toEqual({
      "1": 2,
      "2": 0,
      "3": 0,
      smash: 1,
      heart: 1,
      energy: 2,
    });
  });

  it("numberFame scores triples, extra dice and bonuses", () => {
    expect(numberFame(["2", "2", "1", "3", "smash", "heart"], 0)).toBe(0);
    expect(numberFame(["2", "2", "2", "1", "smash", "heart"], 0)).toBe(2);
    expect(numberFame(["3", "3", "3", "3", "3", "heart"], 0)).toBe(5);
    expect(numberFame(["1", "1", "1", "2", "2", "2"], 1)).toBe(1 + 1 + 2 + 1);
  });

  it("previewDice is null before the first roll and shows the outcome after", () => {
    const s = newState(["a", "b", "c"]);
    startFirstTurn(s, { now: 0 });
    expect(previewDice(s, "a")).toBeNull();
    s.monsters["a"]!.hp = 6;
    s.spots.olimpo = "b";
    setDice(s, ["3", "3", "3", "heart", "energy", "smash"]);
    expect(previewDice(s, "a")).toEqual({
      fame: 3,
      heal: 1,
      energy: 1,
      damage: 1,
      targetIds: ["b"],
      wouldEnter: false,
    });
    s.spots.olimpo = null;
    expect(previewDice(s, "a")?.wouldEnter).toBe(true);
    s.phase = "buying";
    expect(previewDice(s, "a")).toBeNull();
  });
});
