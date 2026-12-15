import { describe, expect, it } from "vitest";
import { ATTACKS, ATTACK_KINDS, attackBetween, attackFor } from "./attacks";
import { compareCards, makeCard } from "./rules";
import type { Card, Element, RoundRecord } from "./types";

function record(a: Card, b: Card): RoundRecord {
  const { outcome, reason } = compareCards(a, b);
  const winnerId = outcome === "win" ? "a" : outcome === "lose" ? "b" : null;
  return {
    round: 1,
    plays: [
      { playerId: "a", card: a, auto: false },
      { playerId: "b", card: b, auto: false },
    ],
    winnerId,
    reason,
  };
}

const c = (element: Element, value: number) => makeCard(element, value);

describe("attackFor", () => {
  it("picks the element matchup of the winner", () => {
    expect(attackFor(record(c("water", 3), c("fire", 9)))).toBe("water-fire");
    expect(attackFor(record(c("fire", 12), c("ice", 2)))).toBeNull();
    expect(attackFor(record(c("ice", 2), c("fire", 4)))).toBe("fire-ice");
    expect(attackFor(record(c("ice", 1), c("water", 11)))).toBe("ice-water");
  });

  it("covers same-element wins", () => {
    expect(attackFor(record(c("fire", 7), c("fire", 3)))).toBe("fire-fire");
    expect(attackFor(record(c("water", 2), c("water", 8)))).toBe("water-water");
    expect(attackFor(record(c("ice", 9), c("ice", 1)))).toBe("ice-ice");
  });

  it("leaves draws and strong winners (10+) to the plain reveal", () => {
    expect(attackFor(record(c("fire", 4), c("fire", 4)))).toBeNull();
    expect(attackFor(record(c("water", 10), c("fire", 1)))).toBeNull();
    expect(attackFor(record(c("ice", 11), c("ice", 9)))).toBeNull();
  });

  it("never maps a losing matchup to an attack", () => {
    expect(attackBetween("fire", "water")).toBeNull();
    expect(attackBetween("ice", "fire")).toBeNull();
    expect(attackBetween("water", "ice")).toBeNull();
  });

  it("has a caption for every attack", () => {
    for (const kind of ATTACK_KINDS) expect(ATTACKS[kind].caption.length).toBeGreaterThan(0);
  });
});
