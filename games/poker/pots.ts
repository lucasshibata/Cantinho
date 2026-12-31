import type { PotView } from "./types";

/** What one player (or a departed one) put in. `live` = still able to win. */
export interface Contribution {
  id: string | null;
  amount: number;
  live: boolean;
}

const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * Main pot and side pots, by the levels of the live players. Folded money stays in the layers it
 * reached; layers with the same eligible players are merged; `dead` money joins the main pot.
 */
export function potLayers(contributions: readonly Contribution[], dead: number): PotView[] {
  const live = contributions.filter((c) => c.live && c.id !== null);
  const levels = [...new Set(live.map((c) => c.amount))].filter((v) => v > 0).sort((a, b) => a - b);
  const pots: PotView[] = [];
  let previous = 0;
  for (const level of levels) {
    let amount = 0;
    for (const c of contributions)
      amount += Math.min(Math.max(c.amount - previous, 0), level - previous);
    const playerIds = live.filter((c) => c.amount >= level).map((c) => c.id as string);
    const last = pots.at(-1);
    if (last && sameIds(last.playerIds, playerIds)) last.amount += amount;
    else pots.push({ amount, playerIds });
    previous = level;
  }
  // Folded money above every live level goes to the last pot; with no level, everything is one pot.
  const excess = contributions.reduce((sum, c) => sum + Math.max(c.amount - previous, 0), 0) + dead;
  if (excess > 0) {
    const above = excess - dead;
    if (pots.length === 0)
      pots.push({ amount: excess, playerIds: live.map((c) => c.id as string) });
    else {
      (pots.at(-1) as PotView).amount += above;
      (pots[0] as PotView).amount += dead;
    }
  }
  return pots;
}

/** The part of the largest street bet that nobody else matched, and who gets it back. */
export function uncovered(bets: readonly { id: string | null; bet: number }[]): {
  id: string;
  amount: number;
} | null {
  const sorted = [...bets].sort((a, b) => b.bet - a.bet);
  const top = sorted[0];
  if (!top || top.id === null) return null;
  const amount = top.bet - (sorted[1]?.bet ?? 0);
  return amount > 0 ? { id: top.id, amount } : null;
}

/** Equal shares; odd chips go one by one in the order given (first winner left of the button). */
export function splitPot(
  amount: number,
  winnerIds: readonly string[],
): { playerId: string; amount: number }[] {
  const share = Math.floor(amount / winnerIds.length);
  const odd = amount - share * winnerIds.length;
  return winnerIds.map((playerId, i) => ({ playerId, amount: share + (i < odd ? 1 : 0) }));
}
