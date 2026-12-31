import { FIXED_MANILHAS, MANILHA_SUITS } from "./constants";
import { RANKS, SUITS, type Card, type Rank, type Variant } from "./types";

export function buildDeck(): Card[] {
  return RANKS.flatMap((rank) =>
    SUITS.map((suit): Card => ({ id: `${rank}-${suit}`, rank, suit })),
  );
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

/** Paulista: the rank after the vira's (after the 3 comes the 4). */
export function manilhaRank(vira: Card): Rank {
  return RANKS[(RANKS.indexOf(vira.rank) + 1) % RANKS.length] as Rank;
}

/** 1 (weakest) to 4 (zap), or null when the card is not a manilha. */
export function manilhaLevel(card: Card, variant: Variant, vira: Card | null): number | null {
  if (variant === "mineiro") {
    const index = FIXED_MANILHAS.indexOf(card.id);
    return index < 0 ? null : index + 1;
  }
  if (!vira || card.rank !== manilhaRank(vira)) return null;
  return MANILHA_SUITS.indexOf(card.suit) + 1;
}

/** Higher wins; equal means a tie. Manilhas are above every other card. */
export function strength(card: Card, variant: Variant, vira: Card | null): number {
  const level = manilhaLevel(card, variant, vira);
  return level === null ? RANKS.indexOf(card.rank) : RANKS.length + level;
}
