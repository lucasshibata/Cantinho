import { HIGH_CARD_VALUE } from "./rules";
import type { Card, Element, RoundRecord } from "./types";

/**
 * Attack animations shown on the TV and on the phones during the reveal. Pure presentation: the server already
 * decided the round; this only picks which animation tells the story.
 *
 * Calm attacks (one per matchup) play when the winning card is below HIGH_CARD_VALUE.
 * A winning card of HIGH_CARD_VALUE or more plays the special attack of its element, whatever
 * it beat. Draws keep the plain reveal.
 */
export type CalmAttackKind =
  "water-fire" | "fire-ice" | "ice-water" | "fire-fire" | "water-water" | "ice-ice";
export type SpecialAttackKind = "fire-special" | "water-special" | "ice-special";
export type AttackKind = CalmAttackKind | SpecialAttackKind;

export const CALM_ATTACK_KINDS: readonly CalmAttackKind[] = [
  "water-fire",
  "fire-ice",
  "ice-water",
  "fire-fire",
  "water-water",
  "ice-ice",
];

export const SPECIAL_ATTACK_KINDS: readonly SpecialAttackKind[] = [
  "fire-special",
  "water-special",
  "ice-special",
];

export const ATTACK_KINDS: readonly AttackKind[] = [...CALM_ATTACK_KINDS, ...SPECIAL_ATTACK_KINDS];

export interface AttackTiming {
  /** Winner card rises, getting ready (specials: starts charging, the screen darkens). */
  readyAt: number;
  /** The effect leaves the winner. */
  effectAt: number;
  /** The effect reaches the loser. */
  impactAt: number;
  /** Result text and the winner's highlight. */
  resultAt: number;
}

/** Timeline of a calm attack, in ms from the start of the reveal (attack-styles.ts follows it). */
export const ATTACK_TIMING: AttackTiming = {
  /** Winner card rises, getting ready. */
  readyAt: 600,
  /** The effect leaves the winner. */
  effectAt: 1_200,
  /** The effect reaches the loser. */
  impactAt: 2_000,
  /** Result text and the winner's highlight. */
  resultAt: 3_200,
};

/** Timeline of a special attack: a longer charge and a bigger impact. Must end before REVEAL_MS. */
export const SPECIAL_TIMING: AttackTiming = {
  readyAt: 300,
  effectAt: 1_500,
  impactAt: 2_400,
  resultAt: 3_700,
};

/** Result text delay when there is no animation (draws). */
export const PLAIN_RESULT_AT = 300;

export interface AttackInfo {
  /** One line telling what happened, shown under the cards (pt-BR). */
  caption: string;
  /** Name of the move, shown big while it charges (specials only). */
  title?: string;
}

export const ATTACKS: Record<AttackKind, AttackInfo> = {
  "water-fire": { caption: "A chuva apagou o fogo!" },
  "fire-ice": { caption: "O fogo derreteu o gelo!" },
  "ice-water": { caption: "O gelo congelou a água!" },
  "fire-fire": { caption: "Uma parede de fogo engoliu a chama menor!" },
  "water-water": { caption: "O redemoinho puxou a carta menor!" },
  "ice-ice": { caption: "O gelo mais duro rachou o outro!" },
  "fire-special": {
    title: "Erupção!",
    caption: "Uma chuva de fogo arrasou a outra carta!",
  },
  "water-special": {
    title: "Tsunami!",
    caption: "Uma onda gigante varreu a outra carta!",
  },
  "ice-special": {
    title: "Nevasca!",
    caption: "A nevasca prendeu a outra carta num bloco de gelo!",
  },
};

export function isSpecialAttack(kind: AttackKind): kind is SpecialAttackKind {
  return (SPECIAL_ATTACK_KINDS as readonly string[]).includes(kind);
}

export function timingFor(kind: AttackKind): AttackTiming {
  return isSpecialAttack(kind) ? SPECIAL_TIMING : ATTACK_TIMING;
}

/** The calm attack for a winner element against a loser element, if there is one. */
export function attackBetween(winner: Element, loser: Element): CalmAttackKind | null {
  const kind = `${winner}-${loser}`;
  return (CALM_ATTACK_KINDS as readonly string[]).includes(kind) ? (kind as CalmAttackKind) : null;
}

/** Which animation a finished round gets; null keeps the plain reveal. */
export function attackFor(record: RoundRecord): AttackKind | null {
  if (record.winnerId === null) return null;
  const winner = record.plays.find((p) => p.playerId === record.winnerId);
  const loser = record.plays.find((p) => p.playerId !== record.winnerId);
  return winner && loser ? attackOf(winner.card, loser.card) : null;
}

/** The attack of a winning card against the card it beat. */
export function attackOf(winner: Card, loser: Card): AttackKind | null {
  if (winner.value >= HIGH_CARD_VALUE) return `${winner.element}-special`;
  return attackBetween(winner.element, loser.element);
}

/** When the result of a round shows up, in ms from the start of the reveal. */
export function resultDelay(kind: AttackKind | null): number {
  return kind ? timingFor(kind).resultAt : PLAIN_RESULT_AT;
}
