import { describe, expect, it } from "vitest";
import { isFlick, previewLines, previewSummary, secondsLeft } from "./controller-format";
import type { DicePreview } from "./types";

const base: DicePreview = {
  fame: 0,
  heal: 0,
  energy: 0,
  damage: 0,
  targetIds: [],
  wouldEnter: false,
};
const nameOf = (id: string) => `P-${id}`;

describe("isFlick", () => {
  it("accepts a long upward drag", () => expect(isFlick(-50, 0)).toBe(true));
  it("rejects a short slow drag", () => expect(isFlick(-20, 0.2)).toBe(false));
  it("accepts a short fast drag", () => expect(isFlick(-20, 1)).toBe(true));
  it("rejects a tiny fast jitter and downward drags", () => {
    expect(isFlick(-5, 3)).toBe(false);
    expect(isFlick(60, 0)).toBe(false);
  });
});

describe("previewLines", () => {
  it("lists every effect", () => {
    const lines = previewLines(
      { fame: 2, heal: 1, energy: 3, damage: 2, targetIds: ["a", "b"], wouldEnter: true },
      nameOf,
    );
    expect(lines).toEqual([
      "+2 Fama",
      "cura 1",
      "+3 Energia",
      "2 de dano em P-a, P-b",
      "Você entra no Olimpo",
    ]);
  });
  it("says nothing happens when empty", () => {
    expect(previewLines(base, nameOf)).toEqual(["Nada acontece"]);
  });
  it("ignores damage with no targets", () => {
    expect(previewLines({ ...base, damage: 3 }, nameOf)).toEqual(["Nada acontece"]);
  });
  it("joins with a dot", () => {
    expect(previewSummary({ ...base, fame: 1, heal: 1 }, nameOf)).toBe("+1 Fama · cura 1");
  });
});

describe("secondsLeft", () => {
  it("rounds up and clamps", () => {
    expect(secondsLeft(4100)).toBe(5);
    expect(secondsLeft(-5)).toBe(0);
  });
});
