/**
 * Effects shared by the engine: card bonuses, damage, healing, entering spots and knock-outs.
 * Pure functions over `State` (they mutate the state they receive and push events).
 */
import { cardDefOf } from "./cards";
import { FEED_SIZE, MONSTER_NAMES } from "./constants";
import type {
  CardDef,
  CardEffect,
  CardEffectKind,
  GameEvent,
  Hit,
  Monster,
  SpotId,
  State,
} from "./types";
import { SPOT_IDS } from "./types";

type EffectOf<K extends CardEffectKind> = Extract<CardEffect, { kind: K }>;

/** Groups the knock-outs of one action: they all share the same `outOrder`. */
export interface Batch {
  n: number | null;
}

export const newBatch = (): Batch => ({ n: null });

export const nameOf = (state: State, id: string): string => {
  const m = state.monsters[id];
  return MONSTER_NAMES[m ? m.monsterIndex % MONSTER_NAMES.length : 0] ?? "Lenda";
};

export function pushFeed(state: State, line: string): void {
  state.feed.push(line);
  while (state.feed.length > FEED_SIZE) state.feed.shift();
}

/** Alive and still in the match, in seat order. */
export function aliveIds(state: State): string[] {
  return state.seatIds.filter((id) => {
    const m = state.monsters[id];
    return m !== undefined && m.alive && !m.removed;
  });
}

export function spotOf(state: State, id: string): SpotId | null {
  for (const spot of SPOT_IDS) if (state.spots[spot] === id) return spot;
  return null;
}

/* ------------------------------------------------------------------ */
/* Card bonuses                                                        */
/* ------------------------------------------------------------------ */

/** The "keep" effects of one kind owned by a monster. */
export function effectsOf<K extends CardEffectKind>(monster: Monster, kind: K): EffectOf<K>[] {
  const out: EffectOf<K>[] = [];
  for (const card of monster.cards) {
    const effect = cardDefOf(card).effect;
    if (effect.kind === kind) out.push(effect as EffectOf<K>);
  }
  return out;
}

function paramOf(effect: CardEffect): number {
  if ("amount" in effect) return effect.amount;
  if ("upTo" in effect) return effect.upTo;
  if ("fame" in effect) return effect.fame;
  return 1;
}

/** Sum of the numeric parameter of the "keep" cards of a kind (1 per card for flag effects). */
export function bonusOf(monster: Monster, kind: CardEffectKind): number {
  return effectsOf(monster, kind).reduce((sum, e) => sum + paramOf(e), 0);
}

export function effectiveCost(monster: Monster, baseCost: number): number {
  return Math.max(0, baseCost - bonusOf(monster, "discount"));
}

/* ------------------------------------------------------------------ */
/* Targets                                                             */
/* ------------------------------------------------------------------ */

/** Who a smash attack of `attackerId` reaches: outsiders if inside a spot, occupants if outside. */
export function attackTargets(state: State, attackerId: string): string[] {
  const inside = spotOf(state, attackerId) !== null;
  return aliveIds(state).filter((id) => {
    if (id === attackerId) return false;
    return inside ? spotOf(state, id) === null : spotOf(state, id) !== null;
  });
}

/* ------------------------------------------------------------------ */
/* Spots                                                               */
/* ------------------------------------------------------------------ */

export function leaveSpot(state: State, id: string): void {
  for (const spot of SPOT_IDS) if (state.spots[spot] === id) state.spots[spot] = null;
}

/** First free spot a monster outside may enter: Olimpo, else Santuário when it exists. */
export function freeSpot(state: State): SpotId | null {
  if (state.spots.olimpo === null) return "olimpo";
  if (state.spotCount === 2 && state.spots.santuario === null) return "santuario";
  return null;
}

/** Moves a monster into a spot (replacing its occupant): `baseFame` + `enter_bonus`. */
export function enterSpot(
  state: State,
  id: string,
  spot: SpotId,
  baseFame: number,
  events: GameEvent[],
): void {
  const m = state.monsters[id];
  if (!m) return;
  leaveSpot(state, id);
  state.spots[spot] = id;
  m.fame += baseFame + bonusOf(m, "enter_bonus");
  events.push({ type: "entered", playerId: id, spot });
  pushFeed(state, `${nameOf(state, id)} entrou no ${spot === "olimpo" ? "Olimpo" : "Santuário"}`);
}

/* ------------------------------------------------------------------ */
/* Damage, healing, knock-out                                          */
/* ------------------------------------------------------------------ */

export function knockOut(state: State, id: string, batch: Batch, events: GameEvent[]): void {
  const m = state.monsters[id];
  if (!m || !m.alive) return;
  if (batch.n === null) batch.n = ++state.outCount;
  m.alive = false;
  m.hp = 0;
  m.outOrder = batch.n;
  leaveSpot(state, id);
  state.discard.push(...m.cards);
  m.cards = [];
  events.push({ type: "eliminated", playerId: id });
  pushFeed(state, `${nameOf(state, id)} foi nocauteado`);
}

/** Armor (`ignore_small_hits`), life loss, `energy_on_hit` and knock-out. Target must be alive. */
export function damage(
  state: State,
  targetId: string,
  amount: number,
  batch: Batch,
  events: GameEvent[],
): Hit {
  const m = state.monsters[targetId];
  if (!m || !m.alive) return { targetId, amount: 0, blocked: true, eliminated: false };
  const armor = bonusOf(m, "ignore_small_hits");
  if (armor > 0 && amount <= armor) {
    return { targetId, amount: 0, blocked: true, eliminated: false };
  }
  const lost = Math.min(m.hp, amount);
  m.hp -= lost;
  if (lost >= 1) m.energy += bonusOf(m, "energy_on_hit");
  if (m.hp <= 0) knockOut(state, targetId, batch, events);
  return { targetId, amount: lost, blocked: false, eliminated: !m.alive };
}

/** Heals up to maxHp; returns what was really healed. */
export function heal(state: State, id: string, amount: number): number {
  const m = state.monsters[id];
  if (!m || !m.alive) return 0;
  const healed = Math.max(0, Math.min(amount, m.maxHp - m.hp));
  m.hp += healed;
  return healed;
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** Applies a bought card's immediate effect ("now" cards, and `max_hp` for "keep"). */
export function applyCardEffect(
  state: State,
  buyerId: string,
  def: CardDef,
  batch: Batch,
  events: GameEvent[],
): void {
  const buyer = state.monsters[buyerId];
  if (!buyer) return;
  const effect = def.effect;
  const name = nameOf(state, buyerId);
  switch (effect.kind) {
    case "fame":
      buyer.fame += effect.amount;
      break;
    case "heal":
      heal(state, buyerId, effect.amount);
      break;
    case "damage_others":
      for (const id of aliveIds(state)) {
        if (id !== buyerId) damage(state, id, effect.amount, batch, events);
      }
      break;
    case "fame_swing":
      buyer.fame += effect.gain;
      for (const id of aliveIds(state)) {
        const other = state.monsters[id];
        if (id !== buyerId && other) other.fame = Math.max(0, other.fame - effect.othersLose);
      }
      break;
    case "take_center":
      if (state.spots.olimpo === buyerId) {
        buyer.fame += effect.fame;
      } else {
        enterSpot(state, buyerId, "olimpo", effect.fame, events);
      }
      break;
    case "fame_self_damage":
      buyer.fame += effect.fame;
      damage(state, buyerId, effect.damage, batch, events);
      break;
    case "max_hp":
      buyer.maxHp += effect.amount;
      heal(state, buyerId, effect.amount);
      break;
    default:
      break;
  }
  pushFeed(state, `${name} comprou ${def.name}`);
}
