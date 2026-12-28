/**
 * Rei das Lendas bot brain: pure functions that read only what a human could see (the public
 * table: dice, monsters, spots, market). Never reads `state.deck` or other players' answers.
 * Also used as the autopilot of disconnected humans.
 */
import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { cardDefOf } from "./cards";
import {
  BOT_BUY_MAX_MS,
  BOT_BUY_MIN_MS,
  BOT_MARK_MS,
  BOT_PICK_MAX_MS,
  BOT_PICK_MIN_MS,
  BOT_ROLL_MAX_MS,
  BOT_ROLL_MIN_MS,
  BOT_YIELD_MAX_MS,
  BOT_YIELD_MIN_MS,
  MONSTER_NAMES,
  START_IN_SPOT_FAME,
  SWEEP_COST,
  WIN_FAME,
} from "./constants";
import { pickedBy } from "./picking";
import { lastRollDone } from "./rules";
import type { CardDef, Face, Input, Monster, State } from "./types";

/* ------------------------------ tuning ------------------------------ */

/** At or below this hp a monster inside a spot leaves when hit. */
export const YIELD_HP = 5;
/** Expected damage of the next attack (used by the leave/stay decision). */
export const PROBABLE_HIT = 3;
/** Near victory the bot stays while hp is above this. */
export const STAY_MIN_HP = 2;
/** Chance of flipping a non-forced leave/stay decision (humans are not predictable). */
export const YIELD_NOISE = 0.12;
/** Outside a spot, hearts are kept at or below this hp. */
export const HEAL_KEEP_HP = 5;
/** The spot occupant is "weak" (worth smashing for) at or below this hp. */
export const WEAK_OCCUPANT_HP = 5;
/** Energy faces are kept when a card is at most this many energy away. */
export const ENERGY_REACH = 3;
/** Chance of greedily keeping energy anyway. */
export const GREEDY_ENERGY = 0.25;
/** Minimum value for a card to be worth buying. */
export const MIN_BUY_VALUE = 2;
/** Sweeping the market needs this much energy... */
export const SWEEP_MIN_ENERGY = 8;
/** ...and nothing worth more than this on the table... */
export const SWEEP_IF_BEST_BELOW = 5;
/** ...and this chance (it is rare). */
export const SWEEP_CHANCE = 0.3;
/** `take_center` / `fame_self_damage` need at least this hp. */
export const RISKY_CARD_MIN_HP = 6;

/** Value of a keep card by effect kind (flat), for the buy decision. */
const KEEP_VALUE: Record<string, number> = {
  extra_die: 9,
  extra_roll: 8,
  bonus_damage: 6,
  ignore_small_hits: 6,
  bonus_triples: 5,
  discount: 5,
  regen: 5,
  fame_start_outside: 5,
  bonus_energy: 4,
  savings: 4,
  enter_bonus: 4,
  bonus_heal: 3,
  energy_on_hit: 3,
};

/* ------------------------------ helpers ------------------------------ */

function spotOf(state: State, id: string): "olimpo" | "santuario" | null {
  if (state.spots.olimpo === id) return "olimpo";
  if (state.spots.santuario === id) return "santuario";
  return null;
}

function ownedDefs(monster: Monster): CardDef[] {
  return monster.cards.map((c) => cardDefOf(c));
}

/** Discount from "Fixo" cards the monster owns. */
function discountOf(monster: Monster): number {
  let total = 0;
  for (const def of ownedDefs(monster)) {
    if (def.effect.kind === "discount") total += def.effect.amount;
  }
  return total;
}

function costFor(def: CardDef, monster: Monster): number {
  return Math.max(0, def.cost - discountOf(monster));
}

function othersAlive(state: State, botId: string): number {
  return Object.values(state.monsters).filter((m) => m.alive && m.playerId !== botId).length;
}

function marketCards(state: State): { slot: number; def: CardDef }[] {
  const out: { slot: number; def: CardDef }[] = [];
  state.market.forEach((id, slot) => {
    if (id) out.push({ slot, def: cardDefOf(id) });
  });
  return out;
}

/** How much the bot wants this card right now (0 = never). */
export function cardValue(def: CardDef, me: Monster, state: State): number {
  const e = def.effect;
  const inSpot = spotOf(state, me.playerId) !== null;
  const others = othersAlive(state, me.playerId);
  switch (e.kind) {
    case "fame":
      return e.amount * 3;
    case "heal": {
      const missing = me.maxHp - me.hp;
      if (missing <= 0) return 0;
      return Math.min(e.amount, missing) * (me.hp <= HEAL_KEEP_HP ? 2.5 : 1);
    }
    case "damage_others":
      return e.amount * others * 0.8;
    case "fame_swing":
      return e.gain * 3 + e.othersLose * others * 1.2;
    case "take_center":
      if (inSpot || me.hp < RISKY_CARD_MIN_HP) return 0;
      return 4 + e.fame * 3;
    case "fame_self_damage":
      if (me.hp < RISKY_CARD_MIN_HP) return 0;
      return e.fame * 3 - e.damage * 0.5;
    case "max_hp":
      return e.amount * 2;
    default:
      if (me.cards.some((c) => cardDefOf(c).id === def.id)) return 0;
      return KEEP_VALUE[e.kind] ?? 2;
  }
}

function bestBuy(state: State, me: Monster): { slot: number; value: number } | null {
  let best: { slot: number; value: number } | null = null;
  for (const { slot, def } of marketCards(state)) {
    if (costFor(def, me) > me.energy) continue;
    const value = cardValue(def, me, state);
    if (value < MIN_BUY_VALUE) continue;
    if (!best || value > best.value) best = { slot, value };
  }
  return best;
}

function bestMarketValue(state: State, me: Monster): number {
  let best = 0;
  for (const { def } of marketCards(state)) best = Math.max(best, cardValue(def, me, state));
  return best;
}

/** A card worth buying is at most `ENERGY_REACH` energy away (but not yet affordable). */
function closeToGoodCard(state: State, me: Monster): boolean {
  return marketCards(state).some(({ def }) => {
    const missing = costFor(def, me) - me.energy;
    return missing > 0 && missing <= ENERGY_REACH && cardValue(def, me, state) >= MIN_BUY_VALUE + 2;
  });
}

/* ------------------------------ keeping dice ------------------------------ */

/** Which dice the bot wants to keep (by index), given the faces on the table. */
export function desiredKeeps(state: State, botId: string, random: () => number): boolean[] {
  const me = state.monsters[botId];
  const faces = state.dice.map((d) => d.face);
  if (!me) return faces.map(() => false);
  const inSpot = spotOf(state, botId) !== null;
  const count = (face: Face): number => faces.filter((f) => f === face).length;

  const occupants = [state.spots.olimpo, state.spots.santuario]
    .filter((id): id is string => id !== null && id !== botId)
    .map((id) => state.monsters[id])
    .filter((m): m is Monster => m !== undefined && m.alive);
  const weakOccupant = occupants.some((m) => m.hp <= WEAK_OCCUPANT_HP);

  const keepSmash =
    inSpot || weakOccupant || (!inSpot && me.hp > HEAL_KEEP_HP && occupants.length > 0);
  const keepHeart = !inSpot && me.hp <= HEAL_KEEP_HP && me.hp < me.maxHp;
  const greedy =
    rollOnce(state, `${botId}:t${state.turnNo}:r${state.rollsUsed}:greedy`, random) < GREEDY_ENERGY;
  const keepEnergy = closeToGoodCard(state, me) || greedy;

  const pairFace: Face = state.rollsUsed <= 1 ? "2" : "3";
  return faces.map((face) => {
    if (face === null) return false;
    if (face === "smash") return keepSmash;
    if (face === "heart") return keepHeart;
    if (face === "energy") return keepEnergy;
    if (count(face) >= 3) return true;
    if (face === "3" && count("3") >= 2) return true;
    if (face === pairFace && count(face) >= 2) return true;
    return false;
  });
}

function chooseRolling(state: State, botId: string, random: () => number): Input | null {
  if (state.turnId !== botId) return null;
  if (state.rollsUsed === 0) return { type: "roll" };
  if (state.dice.some((d) => d.face === null)) return { type: "roll" };
  if (state.rollsUsed >= state.rollsMax) return { type: "resolve" };
  // The bot thinks in "dice to keep"; the rules ask which dice to swap (mark = reroll).
  const want = desiredKeeps(state, botId, random);
  const diff = state.dice.findIndex((d, i) => d.reroll === (want[i] === true));
  if (diff >= 0) return { type: "mark", index: diff, reroll: want[diff] !== true };
  if (!state.dice.some((d) => d.reroll)) return { type: "resolve" };
  return { type: "roll" };
}

/* ------------------------------ yield ------------------------------ */

function chooseYield(state: State, botId: string, random: () => number): Input | null {
  const pending = state.pendingYield;
  const me = state.monsters[botId];
  if (!pending || !me) return null;
  if (!pending.askedIds.includes(botId) || botId in pending.answers) return null;
  const attacker = state.monsters[pending.attackerId];
  const bonus = attacker
    ? ownedDefs(attacker).reduce(
        (sum, d) => sum + (d.effect.kind === "bonus_damage" ? d.effect.amount : 0),
        0,
      )
    : 0;
  const nearWin = me.fame + START_IN_SPOT_FAME >= WIN_FAME;
  const dangerous = me.hp <= Math.max(YIELD_HP, PROBABLE_HIT + bonus);
  if (me.hp <= STAY_MIN_HP) return { type: "yield", leave: true };
  let leave = nearWin ? false : dangerous;
  const flip = rollOnce(state, `${botId}:t${state.turnNo}:yield-noise`, random) < YIELD_NOISE;
  // Never gamble the last hit points or the winning seat.
  if (flip && !(dangerous && me.hp <= STAY_MIN_HP + 2) && !nearWin) leave = !leave;
  return { type: "yield", leave };
}

/* ------------------------------ buying ------------------------------ */

function chooseBuying(state: State, botId: string, random: () => number): Input | null {
  if (state.turnId !== botId) return null;
  const me = state.monsters[botId];
  if (!me) return null;
  const buy = bestBuy(state, me);
  if (buy) return { type: "buy", slot: buy.slot };
  const marketKey = state.market.map((m) => m ?? "-").join(",");
  if (
    me.energy >= SWEEP_MIN_ENERGY &&
    me.energy >= SWEEP_COST &&
    bestMarketValue(state, me) < SWEEP_IF_BEST_BELOW &&
    rollOnce(state, `${botId}:t${state.turnNo}:sweep:${marketKey}`, random) < SWEEP_CHANCE
  ) {
    return { type: "sweep" };
  }
  return { type: "end_turn" };
}

/** A favorite drawn once; if somebody takes it first, the next free one. */
function choosePick(state: State, botId: string, random: () => number): Input | null {
  if (state.pick?.stage !== "open" || state.pick.pickedIds.includes(botId)) return null;
  const count = MONSTER_NAMES.length;
  const favorite = Math.floor(rollOnce(state, `${botId}:pick`, random) * count);
  for (let i = 0; i < count; i++) {
    const monster = (favorite + i) % count;
    if (pickedBy(state, monster) === null) return { type: "pick", monster };
  }
  return null;
}

/* ------------------------------ public API ------------------------------ */

/** The next input of seat `botId`, or null when it is not up to them. Always rule-valid. */
export function chooseBotInput(state: State, botId: string, random: () => number): Input | null {
  if (!state.monsters[botId]?.alive) return null;
  switch (state.phase) {
    case "picking":
      return choosePick(state, botId, random);
    case "rolling":
      return chooseRolling(state, botId, random);
    case "yield":
      return chooseYield(state, botId, random);
    case "buying":
      return chooseBuying(state, botId, random);
    default:
      return null;
  }
}

function situationKey(state: State, botId: string): string {
  const mask = state.dice.map((d) => (d.reroll ? "1" : "0")).join("");
  const faces = state.dice.map((d) => d.face ?? "-").join("");
  const me = state.monsters[botId];
  const market = state.market.map((m) => m ?? "-").join(",");
  return `${botId}:t${state.turnNo}:${state.phase}:r${state.rollsUsed}:k${mask}:f${faces}:e${me?.energy ?? 0}:m${market}`;
}

function delayFor(
  state: State,
  botId: string,
  input: Input,
  key: string,
  random: () => number,
): number {
  const t = rollOnce(state, `${key}:delay`, random);
  switch (input.type) {
    case "mark":
      return BOT_MARK_MS;
    case "pick":
      return between(BOT_PICK_MIN_MS, BOT_PICK_MAX_MS, t);
    case "yield":
      return between(BOT_YIELD_MIN_MS, BOT_YIELD_MAX_MS, t);
    case "buy":
    case "sweep":
    case "end_turn":
      return between(BOT_BUY_MIN_MS, BOT_BUY_MAX_MS, t);
    default:
      return between(BOT_ROLL_MIN_MS, BOT_ROLL_MAX_MS, t);
  }
}

export function decideBot(
  state: State,
  botId: string,
  random: () => number,
): BotPlan<Input> | null {
  // After the last roll the server resolves by itself, so people can read the dice.
  if (lastRollDone(state)) return null;
  const input = chooseBotInput(state, botId, random);
  if (!input) return null;
  const key = input.type === "pick" ? `${botId}:pick:${input.monster}` : situationKey(state, botId);
  return { input, key, delayMs: delayFor(state, botId, input, key, random) };
}
