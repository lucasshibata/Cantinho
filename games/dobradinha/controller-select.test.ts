import { describe, expect, it } from "vitest";
import { cardIndexAt, isDimmed, matchingOption, nextSelection } from "./controller-select";
import { validPlays } from "./plays";
import { cards, playingState } from "./test-helpers";

const options = validPlays(
  playingState(["a", "b"], { a: cards("n7-0", "n7-1", "n7-2", "n9-0", "wild-0") }),
  "a",
);

describe("selection", () => {
  it("plays any single one of the equal cards", () => {
    for (const id of ["n7-0", "n7-1", "n7-2"]) {
      expect(isDimmed(options, [], id)).toBe(false);
      expect(matchingOption(options, nextSelection(options, [], id))?.cardIds).toEqual([id]);
    }
  });

  it("pairs any two equal cards and keeps the third one lit", () => {
    const pair = nextSelection(options, ["n7-2"], "n7-1");
    expect(matchingOption(options, pair)).not.toBeNull();
    expect(isDimmed(options, pair, "n7-0")).toBe(false);
    expect(nextSelection(options, pair, "n7-0")).toEqual(["n7-1", "n7-0"]);
  });

  it("a card that does not match starts a new selection", () => {
    expect(isDimmed(options, ["n7-0"], "n9-0")).toBe(true);
    expect(nextSelection(options, ["n7-0"], "n9-0")).toEqual(["n9-0"]);
    expect(nextSelection(options, ["n7-0", "n7-1"], "n9-0")).toEqual(["n9-0"]);
    expect(nextSelection(options, ["n7-0", "n7-1"], "n7-0")).toEqual(["n7-1"]);
  });
});

describe("cardIndexAt", () => {
  it("finds the card under the finger, clamped to the ends", () => {
    const lefts = [0, 60, 120];
    expect(cardIndexAt(lefts, -20)).toBe(0);
    expect(cardIndexAt(lefts, 59)).toBe(0);
    expect(cardIndexAt(lefts, 60)).toBe(1);
    expect(cardIndexAt(lefts, 500)).toBe(2);
  });
});
