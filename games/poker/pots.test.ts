import { describe, expect, it } from "vitest";
import { potLayers, splitPot, uncovered, type Contribution } from "./pots";

const live = (id: string, amount: number): Contribution => ({ id, amount, live: true });
const folded = (amount: number): Contribution => ({ id: null, amount, live: false });

describe("pot layers", () => {
  it("is a single pot when everybody put in the same", () => {
    expect(potLayers([live("a", 50), live("b", 50)], 0)).toEqual([
      { amount: 100, playerIds: ["a", "b"] },
    ]);
  });

  it("builds side pots for several all-ins", () => {
    expect(potLayers([live("a", 100), live("b", 300), live("c", 600), live("d", 600)], 0)).toEqual([
      { amount: 400, playerIds: ["a", "b", "c", "d"] },
      { amount: 600, playerIds: ["b", "c", "d"] },
      { amount: 600, playerIds: ["c", "d"] },
    ]);
  });

  it("keeps folded money in the layers it reached", () => {
    // 80 folded: all of it below the 100 level. 150 folded: 100 below, 50 in the side pot.
    const pots = potLayers(
      [live("a", 100), live("b", 300), live("c", 300), folded(80), folded(150)],
      0,
    );
    expect(pots).toEqual([
      { amount: 300 + 80 + 100, playerIds: ["a", "b", "c"] },
      { amount: 400 + 50, playerIds: ["b", "c"] },
    ]);
  });

  it("merges layers with the same players and gives dead money to the main pot", () => {
    expect(potLayers([live("a", 100), live("b", 100), folded(10)], 5)).toEqual([
      { amount: 215, playerIds: ["a", "b"] },
    ]);
    expect(potLayers([live("a", 10), live("b", 30), live("c", 30)], 5)).toEqual([
      { amount: 35, playerIds: ["a", "b", "c"] },
      { amount: 40, playerIds: ["b", "c"] },
    ]);
  });

  it("puts folded money above every live level in the last pot", () => {
    expect(potLayers([live("a", 20), live("b", 20), folded(50)], 0)).toEqual([
      { amount: 90, playerIds: ["a", "b"] },
    ]);
  });
});

describe("refund and split", () => {
  it("returns only what nobody matched", () => {
    expect(
      uncovered([
        { id: "a", bet: 500 },
        { id: "b", bet: 120 },
        { id: null, bet: 200 },
      ]),
    ).toEqual({
      id: "a",
      amount: 300,
    });
    expect(
      uncovered([
        { id: "a", bet: 100 },
        { id: "b", bet: 100 },
      ]),
    ).toBeNull();
    expect(
      uncovered([
        { id: null, bet: 100 },
        { id: "b", bet: 20 },
      ]),
    ).toBeNull();
  });

  it("gives the odd chips to the first winners in order", () => {
    expect(splitPot(101, ["a", "b", "c"])).toEqual([
      { playerId: "a", amount: 34 },
      { playerId: "b", amount: 34 },
      { playerId: "c", amount: 33 },
    ]);
  });
});
