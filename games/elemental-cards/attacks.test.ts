import { describe, expect, it } from "vitest";
import {
  ATTACKS,
  ATTACK_KINDS,
  SPECIAL_ATTACK_KINDS,
  attackBetween,
  attackFor,
  timingFor,
  attackOf,
  resultDelay,
} from "./attacks";
import { REVEAL_MS, compareCards, makeCard } from "./rules";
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

describe("attackOf", () => {
  it("picks the attack from the two cards, as the phones do", () => {
    expect(attackOf(makeCard("water", 3), makeCard("fire", 9))).toBe("water-fire");
    expect(attackOf(makeCard("ice", 11), makeCard("water", 12))).toBe("ice-special");
  });

  it("shows the result only after the impact", () => {
    for (const kind of ATTACK_KINDS) {
      expect(resultDelay(kind)).toBeGreaterThan(timingFor(kind).impactAt);
    }
  });
});

describe("attackFor", () => {
  it("picks the element matchup of the winner", () => {
    expect(attackFor(record(c("water", 3), c("fire", 9)))).toBe("water-fire");
    expect(attackFor(record(c("ice", 2), c("fire", 4)))).toBe("fire-ice");
    expect(attackFor(record(c("ice", 1), c("water", 9)))).toBe("ice-water");
  });

  it("covers same-element wins", () => {
    expect(attackFor(record(c("fire", 7), c("fire", 3)))).toBe("fire-fire");
    expect(attackFor(record(c("water", 2), c("water", 8)))).toBe("water-water");
    expect(attackFor(record(c("ice", 9), c("ice", 1)))).toBe("ice-ice");
  });

  it("leaves draws to the plain reveal", () => {
    expect(attackFor(record(c("fire", 4), c("fire", 4)))).toBeNull();
    expect(attackFor(record(c("ice", 12), c("ice", 12)))).toBeNull();
  });

  it("gives strong winners (10+) the special attack of their element", () => {
    expect(attackFor(record(c("fire", 12), c("ice", 2)))).toBe("fire-special");
    expect(attackFor(record(c("water", 10), c("fire", 1)))).toBe("water-special");
    expect(attackFor(record(c("ice", 11), c("ice", 9)))).toBe("ice-special");
    expect(attackFor(record(c("fire", 12), c("fire", 11)))).toBe("fire-special");
    // A strong card that loses does not attack: the calm attack of the winner plays.
    expect(attackFor(record(c("ice", 3), c("water", 12)))).toBe("ice-water");
  });

  it("never maps a losing matchup to an attack", () => {
    expect(attackBetween("fire", "water")).toBeNull();
    expect(attackBetween("ice", "fire")).toBeNull();
    expect(attackBetween("water", "ice")).toBeNull();
  });

  it("has a caption for every attack and a move name for the specials", () => {
    for (const kind of ATTACK_KINDS) expect(ATTACKS[kind].caption.length).toBeGreaterThan(0);
    for (const kind of SPECIAL_ATTACK_KINDS) expect(ATTACKS[kind].title).toBeTruthy();
  });

  it("shows every result before the reveal ends, in order", () => {
    for (const kind of ATTACK_KINDS) {
      const t = timingFor(kind);
      expect(t.readyAt).toBeLessThan(t.effectAt);
      expect(t.effectAt).toBeLessThan(t.impactAt);
      expect(t.impactAt).toBeLessThan(t.resultAt);
      expect(t.resultAt).toBeLessThanOrEqual(REVEAL_MS - 2_000);
    }
  });
});
