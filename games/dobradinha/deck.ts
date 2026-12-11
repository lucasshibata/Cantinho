import { MAX_WILD, MIN_WILD } from "./constants";
import type { Card } from "./types";

/** Copies of each numbered card (value -> copies). Totals 50 cards. */
const NUMBER_COPIES: ReadonlyArray<readonly [number, number]> = [
  [2, 5],
  [3, 6],
  [4, 6],
  [5, 6],
  [6, 6],
  [7, 5],
  [8, 4],
  [9, 3],
  [10, 3],
  [11, 3],
  [12, 3],
];
const WILD_COPIES = 3;
const SKIP_COPIES = 2;
const REVERSE_COPIES = 2;

export const FULL_DECK_SIZE = 57;

/** The deck in a fixed order. Without the reverse cards when there are only two players. */
export function buildDeck(withReverse: boolean): Card[] {
  const cards: Card[] = [];
  for (const [value, copies] of NUMBER_COPIES) {
    for (let i = 0; i < copies; i++) cards.push({ id: `n${value}-${i}`, kind: "number", value });
  }
  for (let i = 0; i < WILD_COPIES; i++) cards.push({ id: `wild-${i}`, kind: "wild", value: 0 });
  for (let i = 0; i < SKIP_COPIES; i++) cards.push({ id: `skip-${i}`, kind: "skip", value: 0 });
  if (withReverse) {
    for (let i = 0; i < REVERSE_COPIES; i++) {
      cards.push({ id: `reverse-${i}`, kind: "reverse", value: 0 });
    }
  }
  return cards;
}

/** Fisher-Yates, in place. Returns the same array. */
export function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = items[i] as T;
    items[i] = items[j] as T;
    items[j] = a;
  }
  return items;
}

export function isSpecial(card: Card): boolean {
  return card.kind === "skip" || card.kind === "reverse";
}

export function isValidWildValue(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= MIN_WILD && (value as number) <= MAX_WILD;
}

/** Value used to compare hands for the starter tie-break (specials and wilds count 0). */
export function tieValue(card: Card): number {
  return card.kind === "number" ? card.value : 0;
}
