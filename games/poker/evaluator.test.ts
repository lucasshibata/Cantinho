import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { buildDeck, shuffle } from "./deck";
import { evaluate, valueOf } from "./evaluator";
import type { Card } from "./types";

const hand = (cards: string) => evaluate(cards.split(" ") as Card[]);
const beats = (a: string, b: string) => expect(hand(a).score).toBeGreaterThan(hand(b).score);
const ties = (a: string, b: string) => expect(hand(a).score).toBe(hand(b).score);

describe("hand categories and names", () => {
  it.each([
    ["As Ks Qs Js Ts 2d 3c", 8, "Royal flush"],
    ["9h 8h 7h 6h 5h Ad Ac", 8, "Straight flush até o 9"],
    ["7s 7h 7d 7c Ks 2d 3c", 7, "Quadra de setes"],
    ["Qs Qh Qd 7c 7s 2d 3c", 6, "Full house, damas com setes"],
    ["As 9s 7s 4s 2s Kd Kc", 5, "Flush, ás maior"],
    ["Ks Qh Jd Tc 9s 2d 2c", 4, "Sequência até o rei"],
    ["7s 7h 7d Kc 9s 4d 2c", 3, "Trinca de setes"],
    ["Ks Kh 9d 9c 4s 3d 2c", 2, "Dois pares, reis e noves"],
    ["Js Jh 9d 7c 4s 3d 2c", 1, "Par de valetes"],
    ["As Jh 9d 7c 4s 3d 2c", 0, "Carta alta, ás"],
  ])("%s", (cards, category, name) => {
    const value = hand(cards);
    expect([value.category, value.name]).toEqual([category, name]);
    expect(value.best).toHaveLength(5);
    expect(evaluate(value.best).score).toBe(value.score);
  });

  it("orders the categories", () => {
    const ladder = [
      "As Jh 9d 7c 4s",
      "2s 2h 9d 7c 4s",
      "2s 2h 3d 3c 4s",
      "2s 2h 2d 7c 4s",
      "As 2h 3d 4c 5s",
      "2s 3s 4s 5s 7s",
      "2s 2h 2d 3c 3s",
      "2s 2h 2d 2c 3s",
      "As 2s 3s 4s 5s",
    ];
    for (let i = 1; i < ladder.length; i++) beats(ladder[i] as string, ladder[i - 1] as string);
  });

  it("names two cards before the flop", () => {
    expect(hand("Ts Th").name).toBe("Par de dez");
    expect(hand("Qs 4h").name).toBe("Carta alta, dama");
    expect(hand("5s 4s 3s 2s As").name).toBe("Straight flush até o 5");
    expect(hand("Qs Jd Th 9c 8s").name).toBe("Sequência até a dama");
  });
});

describe("straights", () => {
  it("counts A-2-3-4-5 as the lowest one", () => {
    expect(hand("As 2h 3d 4c 5s 9d Jc").name).toBe("Sequência até o 5");
    beats("2s 3h 4d 5c 6s", "As 2h 3d 4c 5s");
  });

  it("does not wrap around", () => {
    expect(hand("Qs Kh Ad 2c 3s 8d 9c").category).toBe(0);
    expect(hand("Ks Ah 2d 3c 4s").category).toBe(0);
  });

  it("takes the highest straight of the seven cards", () => {
    expect(hand("As 2h 3d 4c 5s 6d 7c").name).toBe("Sequência até o 7");
  });
});

describe("ties and kickers", () => {
  it("compares kickers", () => {
    beats("As Ah Kd 7c 4s", "Ad Ac Qd Jc Ts");
    beats("As Ah Kd Qc 4s", "Ad Ac Kc Qd 3s");
    beats("Ks Kh 9d 9c As", "Kd Kc 9s 9h Qs");
    beats("7s 7h 7d 7c As", "7s 7h 7d 7c Ks");
    beats("3s 3h 3d 2c 2s", "2s 2h 2d Ac As");
    beats("As 9s 7s 4s 3s", "Ah 9h 7h 4h 2h");
  });

  it("uses only the best five of seven", () => {
    ties("As Kh Qd Jc 9s 2d 3c", "Ad Ks Qh Jd 9c 4d 5c");
    // Three pairs: the third one is only a kicker candidate.
    expect(hand("As Ah Kd Kc Qs Qh 2c").name).toBe("Dois pares, ases e reis");
    ties("As Ah Kd Kc Qs Qh 2c", "Ad Ac Ks Kh Qd 3s 2d");
    // Two trips make a full house with the higher one on top.
    expect(hand("9s 9h 9d 4c 4s 4h 2c").name).toBe("Full house, noves com quatros");
  });

  it("splits when the board plays", () => {
    const board = "Ts Jh Qd Kc As";
    ties(`${board} 2d 3c`, `${board} 4d 5c`);
  });

  it("never breaks a tie by suit", () => {
    ties("As Ks 7d 5c 3h", "Ah Kh 7c 5s 3d");
    ties("As Ks Qs Js 9s", "Ah Kh Qh Jh 9h");
  });
});

/* An independent and naive 5-card evaluator, to cross-check the fast one over random hands. */
function naiveFive(cards: readonly Card[]): number[] {
  const values = cards.map(valueOf).sort((a, b) => b - a);
  const counts = values.map((v) => values.filter((other) => other === v).length);
  const byCount = values
    .map((v, i) => [counts[i] as number, v] as const)
    .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const flush = new Set(cards.map((c) => c[1])).size === 1;
  const distinct = new Set(values).size === 5;
  const wheel = distinct && values[0] === 14 && values[1] === 5;
  const straight = wheel || (distinct && (values[0] as number) - (values[4] as number) === 4);
  const high = wheel ? 5 : (values[0] as number);
  const [a = 0, b = 0] = [byCount[0]?.[0], byCount[3]?.[0]];
  if (straight && flush) return [8, high];
  if (a === 4) return [7, ...byCount.map((c) => c[1])];
  if (a === 3 && b === 2) return [6, ...byCount.map((c) => c[1])];
  if (flush) return [5, ...values];
  if (straight) return [4, high];
  const category = a === 3 ? 3 : a === 2 && byCount[2]?.[0] === 2 ? 2 : a === 2 ? 1 : 0;
  return [category, ...byCount.map((c) => c[1])];
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return Math.sign(diff);
  }
  return 0;
}

function naiveBest(cards: readonly Card[]): number[] {
  let best: number[] = [-1];
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const value = naiveFive(cards.filter((_, k) => k !== i && k !== j));
      if (compare(value, best) > 0) best = value;
    }
  }
  return best;
}

describe("cross-check against brute force", () => {
  it("agrees on category and order over random 7-card hands", () => {
    const random = seededRandom(42);
    let previous: { cards: Card[]; naive: number[] } | null = null;
    for (let i = 0; i < 4_000; i++) {
      // A short deck every other time, to force pairs, straights and flushes.
      const source =
        i % 2 === 0 ? buildDeck() : buildDeck().filter((c) => valueOf(c) >= 9 || c[1] === "s");
      const cards = shuffle(source, random).slice(0, 7);
      const fast = evaluate(cards);
      const naive = naiveBest(cards);
      expect(fast.category, cards.join(" ")).toBe(naive[0]);
      expect(compare(naiveFive(fast.best), naive), cards.join(" ")).toBe(0);
      expect(fast.best.every((c) => cards.includes(c))).toBe(true);
      if (previous) {
        const other = evaluate(previous.cards);
        expect(Math.sign(fast.score - other.score)).toBe(compare(naive, previous.naive));
      }
      previous = { cards, naive };
    }
  });
});
