/** Dice maths (pure): faces, counts, number triples and what the table would do if resolved. */
import { TRIPLE_SIZE, EXTRA_DIE_FAME } from "./constants";
import { attackTargets, bonusOf, freeSpot, spotOf } from "./effects";
import { FACES, type DicePreview, type Face, type State } from "./types";

export function rollFace(random: () => number): Face {
  return FACES[Math.min(FACES.length - 1, Math.floor(random() * FACES.length))] as Face;
}

export function countFaces(faces: readonly Face[]): Record<Face, number> {
  const counts: Record<Face, number> = { "1": 0, "2": 0, "3": 0, smash: 0, heart: 0, energy: 0 };
  for (const face of faces) counts[face]++;
  return counts;
}

/** Fame of the number triples: n for three n's, +1 per extra matching die, +bonus per triple. */
export function numberFame(faces: readonly Face[], bonusTriples: number): number {
  const counts = countFaces(faces);
  let fame = 0;
  for (const n of [1, 2, 3] as const) {
    const c = counts[String(n) as "1" | "2" | "3"];
    if (c >= TRIPLE_SIZE) fame += n + (c - TRIPLE_SIZE) * EXTRA_DIE_FAME + bonusTriples;
  }
  return fame;
}

/** Everything the dice on the table give to `playerId` (armor of the targets not considered). */
export interface DiceOutcome {
  faces: Face[];
  fame: number;
  /** Hearts really healing (0 inside a spot; capped by missing life). */
  heal: number;
  energy: number;
  smash: number;
  /** Damage per hit, bonus included (0 without smashes). */
  damage: number;
  targetIds: string[];
  fromSpot: boolean;
}

export function diceOutcome(state: State, playerId: string): DiceOutcome | null {
  const m = state.monsters[playerId];
  if (!m) return null;
  const faces: Face[] = [];
  for (const die of state.dice) {
    if (die.face === null) return null;
    faces.push(die.face);
  }
  const counts = countFaces(faces);
  const fromSpot = spotOf(state, playerId) !== null;
  const fame = numberFame(faces, bonusOf(m, "bonus_triples"));
  const rawHeal = !fromSpot && counts.heart > 0 ? counts.heart + bonusOf(m, "bonus_heal") : 0;
  const heal = Math.max(0, Math.min(rawHeal, m.maxHp - m.hp));
  const energy = counts.energy > 0 ? counts.energy + bonusOf(m, "bonus_energy") : 0;
  const smash = counts.smash;
  const damage = smash >= 1 ? smash + bonusOf(m, "bonus_damage") : 0;
  const targetIds = smash >= 1 ? attackTargets(state, playerId) : [];
  return { faces, fame, heal, energy, smash, damage, targetIds, fromSpot };
}

/** What the dice would do if resolved now; null before the first roll or outside `rolling`. */
export function previewDice(state: State, playerId: string): DicePreview | null {
  if (state.phase !== "rolling" || state.rollsUsed === 0) return null;
  const outcome = diceOutcome(state, playerId);
  const m = state.monsters[playerId];
  if (!outcome || !m) return null;
  return {
    fame: outcome.fame,
    heal: outcome.heal,
    energy: outcome.energy,
    damage: outcome.damage,
    targetIds: outcome.targetIds,
    wouldEnter: m.alive && !outcome.fromSpot && freeSpot(state) !== null,
  };
}
