import type { SoundCue } from "@party-games/ui";
import { HIGH_CARD_VALUE } from "./rules";
import type { Element, RoundRecord } from "./types";

/**
 * Attack animations shown on the TV during the reveal. Pure presentation: the server already
 * decided the round; this only picks which animation tells the story.
 *
 * For now only calm attacks exist, used when the winning card is below HIGH_CARD_VALUE.
 * Strong cards (10+) and draws keep the plain reveal until their own attacks are designed.
 */
export type AttackKind =
  "water-fire" | "fire-ice" | "ice-water" | "fire-fire" | "water-water" | "ice-ice";

export const ATTACK_KINDS: readonly AttackKind[] = [
  "water-fire",
  "fire-ice",
  "ice-water",
  "fire-fire",
  "water-water",
  "ice-ice",
];

/** Timeline of a calm attack, in ms from the start of the reveal (attack-styles.ts follows it). */
export const ATTACK_TIMING = {
  /** Winner card rises, getting ready. */
  readyAt: 600,
  /** The effect leaves the winner. */
  effectAt: 1_200,
  /** The effect reaches the loser. */
  impactAt: 2_000,
  /** Result text and the winner's highlight. */
  resultAt: 3_200,
} as const;

/** Result text delay when there is no animation (draws, strong cards). */
export const PLAIN_RESULT_AT = 300;

export interface AttackInfo {
  /** One line telling what happened, shown under the cards (pt-BR). */
  caption: string;
  /** Sound played at the impact. */
  impactCue: SoundCue;
}

export const ATTACKS: Record<AttackKind, AttackInfo> = {
  "water-fire": { caption: "A água apagou o fogo!", impactCue: "splash" },
  "fire-ice": { caption: "O fogo derreteu o gelo!", impactCue: "sizzle" },
  "ice-water": { caption: "O gelo congelou a água!", impactCue: "frost" },
  "fire-fire": { caption: "A chama maior engoliu a menor!", impactCue: "flare" },
  "water-water": { caption: "A correnteza maior arrastou a menor!", impactCue: "bubbles" },
  "ice-ice": { caption: "O gelo mais duro rachou o outro!", impactCue: "crack" },
};

/** The calm attack for a winner element against a loser element, if there is one. */
export function attackBetween(winner: Element, loser: Element): AttackKind | null {
  const kind = `${winner}-${loser}`;
  return (ATTACK_KINDS as readonly string[]).includes(kind) ? (kind as AttackKind) : null;
}

/** Which animation a finished round gets; null keeps the plain reveal. */
export function attackFor(record: RoundRecord): AttackKind | null {
  if (record.winnerId === null) return null;
  const winner = record.plays.find((p) => p.playerId === record.winnerId);
  const loser = record.plays.find((p) => p.playerId !== record.winnerId);
  if (!winner || !loser) return null;
  if (winner.card.value >= HIGH_CARD_VALUE) return null;
  return attackBetween(winner.card.element, loser.card.element);
}
