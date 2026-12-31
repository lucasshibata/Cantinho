import { RANKS, SUITS, type Card } from "./types";

export const buildDeck = (): Card[] =>
  SUITS.flatMap((suit) => RANKS.map((rank): Card => `${rank}${suit}`));

/** Fisher-Yates with the injected randomness. Returns a new array. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}
