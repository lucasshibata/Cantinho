/* What the TV concludes from the result it received (pure, tested). Nothing here decides who wins. */
import type { Card, HandResult } from "./types";

export function potName(pot: number): string {
  return pot === 0 ? "Pote principal" : `Paralelo ${pot}`;
}

export function winnerIds(result: HandResult): Set<string> {
  return new Set(result.awards.flatMap((a) => a.winners.map((w) => w.playerId)));
}

/** Chips each player received, adding up every pot. */
export function gains(result: HandResult): Map<string, number> {
  const total = new Map<string, number>();
  for (const award of result.awards) {
    for (const { playerId, amount } of award.winners)
      total.set(playerId, (total.get(playerId) ?? 0) + amount);
  }
  return total;
}

export interface Showcase {
  /** Cards of the best hand(s) of the main pot: the ones lit on the board. */
  cards: Set<Card>;
  handName: string | null;
  /** Winners of the main pot. */
  playerIds: string[];
}

export function showcase(result: HandResult): Showcase {
  const main = result.awards.find((a) => a.pot === 0) ?? result.awards[0];
  const playerIds = main?.winners.map((w) => w.playerId) ?? [];
  const reveals = result.uncontested
    ? []
    : result.reveals.filter((r) => playerIds.includes(r.playerId));
  return {
    cards: new Set(reveals.flatMap((r) => r.best)),
    handName: reveals[0]?.handName ?? null,
    playerIds,
  };
}
