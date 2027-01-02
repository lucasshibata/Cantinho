import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_URLS, eventSound, outcomeSounds } from "./sounds";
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

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/andarilhos/sons/*.mp3"),
).map((path) => path.replace("../../apps/web/public", ""));
const heard = (over: Partial<Outcome>) => outcomeSounds(outcome(over)).map((clip) => clip.src);

describe("sounds", () => {
  it("has one file for each sound, and no file left over", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("leaves walking and stops to the screen", () => {
    expect(eventSound({ type: "walk", playerId: "p-1", steps: 3 })).toBeNull();
    expect(eventSound({ type: "outcome", outcome: outcome({}) })).toBeNull();
  });

  it("marks the awards", () => {
    expect(eventSound({ type: "award", id: "meals", stage: "suspense", someone: false })).toBe(SOUNDS.suspense);
    expect(eventSound({ type: "award", id: "meals", stage: "reveal", someone: true })).toBe(SOUNDS.award);
    expect(eventSound({ type: "award", id: "meals", stage: "reveal", someone: false })).toBe(SOUNDS.nobody);
    expect(eventSound({ type: "final" })).toBe(SOUNDS.win);
  });

  it("changes with what happened", () => {
    expect(heard({ itemIds: ["dango"] })).toEqual([SOUNDS.market.src]);
    expect(heard({})).toEqual([SOUNDS.nothing.src]);
    expect(heard({ kind: "inn", dishId: "soba" })).toEqual([SOUNDS.meal.src]);
    expect(heard({ kind: "sea", part: { view: "sea", part: 2 } })).toEqual([SOUNDS.sea.src]);
    expect(heard({ kind: "sea", part: { view: "sea", part: 5 }, firstToFinish: true })).toEqual([SOUNDS.painted.src]);
  });

  it("plays in sequence what happens together", () => {
    const clips = outcomeSounds(outcome({ kind: "encounter", part: { view: "bamboo", part: 1 }, ability: true }));
    expect(clips.map((clip) => clip.src)).toEqual([SOUNDS.encounter.src, SOUNDS.bamboo.src, SOUNDS.ability.src]);
    expect(clips.map((clip) => clip.delay ?? 0)).toEqual([0, 0.8, 1.6]);
  });
});
