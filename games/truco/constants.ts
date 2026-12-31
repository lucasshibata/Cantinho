import type { Card, DeckKind, RaiseName, Suit, Variant } from "./types";

/** Points that win the match. */
export const TARGET = 12;
export const CARDS_PER_HAND = 3;
/** Tables of 2x2 and 3x3 (the room fills the empty seats with bots). */
export const TABLE_SIZES = [4, 6] as const;

export const TURN_CHOICES_MS = [15_000, 30_000, 60_000, null] as const;
export const DEFAULT_TURN_MS = 30_000;

export interface VariantRules {
  label: string;
  /** What a hand is worth without truco. */
  base: number;
  /** In order. */
  raises: readonly { name: RaiseName; value: number }[];
  /** Score that leads to the special hand. */
  specialAt: number;
  /** Value of the special hand when played, and what running from it gives away. */
  specialValue: number;
  specialRun: number;
  /** Name of the special hand. */
  specialLabel: string;
}

export const VARIANT_RULES: Record<Variant, VariantRules> = {
  paulista: {
    label: "Truco Paulista",
    base: 1,
    raises: [
      { name: "truco", value: 3 },
      { name: "seis", value: 6 },
      { name: "nove", value: 9 },
      { name: "doze", value: 12 },
    ],
    specialAt: 11,
    specialValue: 3,
    specialRun: 1,
    specialLabel: "Mão de 11",
  },
  mineiro: {
    label: "Truco Mineiro",
    base: 2,
    raises: [
      { name: "truco", value: 4 },
      { name: "seis", value: 6 },
      { name: "nove", value: 10 },
      { name: "doze", value: 12 },
    ],
    specialAt: 10,
    specialValue: 4,
    specialRun: 2,
    specialLabel: "Mão de 10",
  },
};

export const DECK_LABEL: Record<DeckKind, string> = { full: "Baralho cheio", short: "Baralho vazio" };

/** Paulista: suits of the manilhas, from the weakest to the zap. */
export const MANILHA_SUITS: readonly Suit[] = ["diamonds", "spades", "hearts", "clubs"];
/** Mineiro: fixed manilhas, from the weakest to the zap. */
export const FIXED_MANILHAS: readonly Card["id"][] = ["7-diamonds", "A-spades", "7-hearts", "4-clubs"];

export const RAISE_LABEL: Record<RaiseName, string> = {
  truco: "Truco!",
  seis: "Seis!",
  nove: "Nove!",
  doze: "Doze!",
};

export const TRICK_END_MS = 2_200;
export const HAND_END_MS = 5_500;
/** Final screen: time for the leader to ask for a rematch before the room scoreboard. */
export const FINAL_MS = 20_000;
/** Between two moves of the bot brain for somebody absent. */
export const AUTOPILOT_STEP_MS = 1_500;
export const LOG_SIZE = 8;

/** Taunts: a pause between two and a maximum per minute, for each player. */
export const TAUNT_GAP_MS = 5_000;
export const TAUNT_WINDOW_MS = 60_000;
export const TAUNT_MAX_PER_WINDOW = 5;

export const TAUNTS: readonly { id: string; text: string }[] = [
  { id: "fraco", text: "Tá fraco, hein?" },
  { id: "zap", text: "O zap tá comigo!" },
  { id: "marreco", text: "Corre, marreco!" },
  { id: "conta", text: "Pode pedir a conta!" },
  { id: "pato", text: "Caiu que nem um pato!" },
  { id: "duvido", text: "Duvido!" },
  { id: "aula", text: "Anota aí que é aula" },
  { id: "sorte", text: "Isso é sorte…" },
  { id: "saideira", text: "Já é a saideira?" },
  { id: "medo", text: "Tá com medo?" },
];
