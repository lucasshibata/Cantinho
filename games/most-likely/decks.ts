/** Phrase packs the group picks from before the first round (phrases live in `prompts.ts`). */
export const DECK_IDS = ["classic", "adult"] as const;
export type DeckId = (typeof DECK_IDS)[number];

export interface DeckInfo {
  label: string;
  description: string;
}

export const DECKS: Readonly<Record<DeckId, DeckInfo>> = {
  classic: { label: "Clássica", description: "Para jogar com todo mundo, até com a família." },
  adult: { label: "Adulta (+18)", description: "Paquera, bebedeira, ex e outras vergonhas." },
};

export function isDeckId(value: unknown): value is DeckId {
  return DECK_IDS.some((id) => id === value);
}
