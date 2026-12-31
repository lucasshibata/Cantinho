import { CATEGORY, handName } from "./hand-names";
import { RANKS, type Card } from "./types";

/** Best hand made of up to 5 of the given cards (2 to 7). */
export interface HandValue {
  category: number;
  /** Higher is better; equal means a tie (suits never count). */
  score: number;
  best: Card[];
  name: string;
}

export const valueOf = (card: Card): number => RANKS.indexOf(card[0] as (typeof RANKS)[number]) + 2;

/** Highest card of a straight among these cards (one per value kept), or null. */
function straightCards(cards: readonly Card[]): { high: number; cards: Card[] } | null {
  const byValue = new Map<number, Card>();
  for (const card of cards) if (!byValue.has(valueOf(card))) byValue.set(valueOf(card), card);
  const ace = byValue.get(14);
  if (ace) byValue.set(1, ace);
  for (let high = 14; high >= 5; high--) {
    const run = [0, 1, 2, 3, 4].map((step) => byValue.get(high - step));
    if (run.every((c): c is Card => c !== undefined)) return { high, cards: run };
  }
  return null;
}

/** Cards grouped by value: bigger groups first, then higher values. */
function groupsOf(sorted: readonly Card[]): Card[][] {
  const groups = new Map<number, Card[]>();
  for (const card of sorted) {
    const value = valueOf(card);
    groups.set(value, [...(groups.get(value) ?? []), card]);
  }
  return [...groups.values()].sort(
    (a, b) => b.length - a.length || valueOf(b[0] as Card) - valueOf(a[0] as Card),
  );
}

function build(category: number, ranks: readonly number[], best: Card[]): HandValue {
  let score = category;
  for (let i = 0; i < 5; i++) score = score * 15 + (ranks[i] ?? 0);
  return { category, score, best, name: handName(category, ranks) };
}

/** A made group followed by the best other cards, up to 5 in total. */
function grouped(category: number, made: Card[][], sorted: readonly Card[]): HandValue {
  const core = made.flat();
  const kickers = sorted.filter((c) => !core.includes(c)).slice(0, 5 - core.length);
  const ranks = [...made.map((g) => valueOf(g[0] as Card)), ...kickers.map(valueOf)];
  return build(category, ranks, [...core, ...kickers]);
}

function flushCards(sorted: readonly Card[]): Card[] | null {
  for (const suit of ["s", "h", "d", "c"]) {
    const same = sorted.filter((c) => c[1] === suit);
    if (same.length >= 5) return same;
  }
  return null;
}

export function evaluate(cards: readonly Card[]): HandValue {
  const sorted = [...cards].sort((a, b) => valueOf(b) - valueOf(a));
  const flush = flushCards(sorted);
  const straightFlush = flush ? straightCards(flush) : null;
  if (straightFlush)
    return build(CATEGORY.straightFlush, [straightFlush.high], straightFlush.cards);

  const groups = groupsOf(sorted);
  const [first = [], second = []] = groups;
  if (first.length === 4) return grouped(CATEGORY.quads, [first], sorted);
  if (first.length === 3 && second.length >= 2) {
    return grouped(CATEGORY.fullHouse, [first, second.slice(0, 2)], sorted);
  }
  if (flush) {
    const best = flush.slice(0, 5);
    return build(CATEGORY.flush, best.map(valueOf), best);
  }
  const straight = straightCards(sorted);
  if (straight) return build(CATEGORY.straight, [straight.high], straight.cards);
  if (first.length === 3) return grouped(CATEGORY.trips, [first], sorted);
  if (first.length === 2 && second.length === 2)
    return grouped(CATEGORY.twoPair, [first, second], sorted);
  if (first.length === 2) return grouped(CATEGORY.pair, [first], sorted);
  const best = sorted.slice(0, 5);
  return build(CATEGORY.high, best.map(valueOf), best);
}
