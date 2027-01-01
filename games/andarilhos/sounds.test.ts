import { describe, expect, it } from "vitest";
import { eventCue, outcomeCue } from "./sounds";
import type { Outcome } from "./types";

const outcome = (over: Partial<Outcome>): Outcome => ({
  seq: 1,
  playerId: "p-1",
  position: 1,
  kind: "market",
  coins: 0,
  points: 0,
  itemIds: [],
  dishId: null,
  encounterId: null,
  offered: 0,
  part: null,
  firstToFinish: false,
  ability: false,
  ...over,
});

describe("sounds", () => {
  it("leaves walking and stops to the screen", () => {
    expect(eventCue({ type: "walk", playerId: "p-1", steps: 3 })).toBeNull();
    expect(eventCue({ type: "outcome", outcome: outcome({}) })).toBeNull();
  });

  it("marks the awards", () => {
    expect(eventCue({ type: "award", id: "meals", stage: "suspense", someone: false })).toBe("roll");
    expect(eventCue({ type: "award", id: "meals", stage: "reveal", someone: true })).toBe("point");
    expect(eventCue({ type: "final" })).toBe("win");
  });

  it("changes with what happened", () => {
    expect(outcomeCue(outcome({ itemIds: ["dango"] }))).toBe("coin");
    expect(outcomeCue(outcome({}))).toBe("tap");
    expect(outcomeCue(outcome({ kind: "sea", part: { view: "sea", part: 5 }, firstToFinish: true }))).toBe("scoreboard");
  });
});
