import { ACTION_POINTS, WILD_POINTS } from "./constants";
import { COLORS, type Card, type CardKind, type MassMode } from "./types";

const COLORED_ACTIONS = ["skip", "reverse", "draw2"] as const;
const WILDS = ["wild", "wild4"] as const;

/** The 108 cards, in a fixed order. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const color of COLORS) {
    for (let value = 0; value <= 9; value++) {
      for (let copy = 0; copy < (value === 0 ? 1 : 2); copy++) {
        deck.push({ id: `${color}-${value}-${copy}`, kind: "number", color, value });
      }
    }
    for (const kind of COLORED_ACTIONS) {
      for (let copy = 0; copy < 2; copy++) {
        deck.push({ id: `${color}-${kind}-${copy}`, kind, color, value: null });
      }
    }
  }
  for (const kind of WILDS) {
    for (let copy = 0; copy < 4; copy++) {
      deck.push({ id: `${kind}-${copy}`, kind, color: null, value: null });
    }
  }
  return deck;
}

/** Fisher-Yates on a copy. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function isWild(card: Card): boolean {
  return card.kind === "wild" || card.kind === "wild4";
}

/** Mass discard: `other` may go down with `first`. Only number cards are ever grouped. */
export function canGroup(mode: MassMode, first: Card, other: Card): boolean {
  if (mode === "off" || first.id === other.id) return false;
  if (first.kind !== "number" || other.kind !== "number") return false;
  return mode === "number" ? first.value === other.value : first.color === other.color;
}

export function cardPoints(card: Card): number {
  if (card.kind === "number") return card.value ?? 0;
  return isWild(card) ? WILD_POINTS : ACTION_POINTS;
}

export function handPoints(hand: readonly Card[]): number {
  return hand.reduce((sum, card) => sum + cardPoints(card), 0);
}

const KIND_ORDER: readonly CardKind[] = ["number", "skip", "reverse", "draw2", "wild", "wild4"];

/** Hand as shown to its owner: by color, numbers first, wilds at the end. */
export function sortHand(hand: readonly Card[]): Card[] {
  const rank = (c: Card) =>
    (c.color ? COLORS.indexOf(c.color) : COLORS.length) * 1000 +
    KIND_ORDER.indexOf(c.kind) * 100 +
    (c.value ?? 0);
  return [...hand].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
}
