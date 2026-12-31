import { FIXED_MANILHAS, MANILHA_SUITS } from "./constants";
import { RANKS, SUITS, type Card, type CardRules, type DeckKind, type Rank } from "./types";

/** Ranks taken out of the short deck. */
const LOW_RANKS: readonly Rank[] = ["4", "5", "6", "7"];

/** Common ranks of the deck, from the weakest (the manilhas of Mineiro are apart). */
export function deckRanks(deck: DeckKind): readonly Rank[] {
  return deck === "full" ? RANKS : RANKS.filter((r) => !LOW_RANKS.includes(r));
}

/** 40 cards; short: 24 (Paulista) or 27 (Mineiro, which keeps 4 of clubs, 7 of hearts and 7 of diamonds). */
export function buildDeck({ variant, deck }: CardRules): Card[] {
  const ranks = deckRanks(deck);
  return RANKS.flatMap((rank) =>
    SUITS.map((suit): Card => ({ id: `${rank}-${suit}`, rank, suit })),
  ).filter((c) => ranks.includes(c.rank) || (variant === "mineiro" && FIXED_MANILHAS.includes(c.id)));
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

/** Paulista: the rank after the vira's (after the 3 comes the weakest: 4, or Q in the short deck). */
export function manilhaRank(vira: Card, deck: DeckKind): Rank {
  const ranks = deckRanks(deck);
  return ranks[(ranks.indexOf(vira.rank) + 1) % ranks.length] as Rank;
}

/** 1 (weakest) to 4 (zap), or null when the card is not a manilha. */
export function manilhaLevel(card: Card, rules: CardRules, vira: Card | null): number | null {
  if (rules.variant === "mineiro") {
    const index = FIXED_MANILHAS.indexOf(card.id);
    return index < 0 ? null : index + 1;
  }
  if (!vira || card.rank !== manilhaRank(vira, rules.deck)) return null;
  return MANILHA_SUITS.indexOf(card.suit) + 1;
}

/** Higher wins; equal means a tie. Manilhas are above every other card. */
export function strength(card: Card, rules: CardRules, vira: Card | null): number {
  const level = manilhaLevel(card, rules, vira);
  return level === null ? RANKS.indexOf(card.rank) : RANKS.length + level;
}
