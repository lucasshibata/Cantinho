import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  BOT_MAX_MS,
  BOT_MIN_MS,
  BOT_NOISE,
  CATEGORIES,
  MEAL_POINTS,
  RICE_COINS,
  SOUVENIRS,
  SPRING_POINTS,
  TEMPLE_MAX,
  TEMPLE_MIN,
  TEMPLE_POINTS_PER_COIN,
  VIEW_PARTS,
  souvenirInfo,
} from "./config";
import { abilityAmount, moveOptions, seatOf } from "./queries";
import type { Seat, State } from "./state";
import { souvenirValue } from "./stops";
import type { Input, MenuDish, MoveOption } from "./types";

/*
 * Bot brain: every choice is worth an estimate in points. Only public information is used
 * (never the decks).
 */

/** Points lost for each space jumped over (turns the bot will not have). */
const SKIP_COST = 1.2;
/** Value of each coin, by how many are in the purse: the first ones pay the next meal. */
const coinWorth = (coins: number) => (coins <= 2 ? 1.8 : coins <= 5 ? 1 : 0.6);
/** Chance-weighted value of the awards each stop helps with. */
const AWARD_HOPE = 0.5;
const INN_EARLY = 0.5;
const TEMPLE_HOPE = 0.5;

const spendCost = (coins: number, spent: number) =>
  Array.from({ length: spent }, (_, i) => coinWorth(coins - i)).reduce((a, b) => a + b, 0);
const gainValue = (coins: number, gained: number) =>
  Array.from({ length: gained }, (_, i) => coinWorth(coins + i + 1)).reduce((a, b) => a + b, 0);

function dishValue(seat: Seat, dish: Pick<MenuDish, "cost">): number {
  const points = MEAL_POINTS + abilityAmount(seat, "meal_points");
  // Dearer dishes help in the appetite award.
  return points + dish.cost * 0.4 - spendCost(seat.coins, dish.cost);
}

/**
 * Everybody gets to the inn sooner or later, so the meal is not a reason to hurry: only the
 * better menu and the first arrival are.
 */
function innValue(state: State, seat: Seat, position: number): number {
  if (state.menus[position]) return INN_EARLY;
  return INN_EARLY * 2 + gainValue(seat.coins, abilityAmount(seat, "first_inn_coins"));
}

/** Average value of one more souvenir, before the price. */
function nextSouvenirValue(seat: Seat): number {
  const samples = CATEGORIES.map((category) => SOUVENIRS.find((s) => s.category === category)?.id ?? "");
  return samples.reduce((sum, id) => sum + souvenirValue(seat.itemIds, id), 0) / samples.length;
}

function marketValue(seat: Seat): number {
  const coins = seat.coins + abilityAmount(seat, "market_coins");
  const cards = Math.min(2.5, Math.max(0, coins - 2) / 1.6);
  const each = nextSouvenirValue(seat) + abilityAmount(seat, "souvenir_points") + AWARD_HOPE - 1.2;
  return cards * each + gainValue(seat.coins, abilityAmount(seat, "market_coins"));
}

function offerValue(seat: Seat, coins: number): number {
  const counted = coins + abilityAmount(seat, "temple_gift");
  return counted * (TEMPLE_POINTS_PER_COIN + TEMPLE_HOPE) - spendCost(seat.coins, coins);
}

const bestOffer = (seat: Seat) =>
  Math.max(
    ...Array.from({ length: Math.max(0, Math.min(TEMPLE_MAX, seat.coins) - TEMPLE_MIN + 1) }, (_, i) =>
      offerValue(seat, TEMPLE_MIN + i),
    ),
  );

function stopValue(state: State, seat: Seat, option: MoveOption): number {
  const { kind } = option;
  switch (kind) {
    case "village":
      return 0;
    case "inn":
      return innValue(state, seat, option.position);
    case "rice":
      return gainValue(seat.coins, RICE_COINS + abilityAmount(seat, "rice_coins"));
    case "spring": {
      const average = SPRING_POINTS.reduce<number>((a, b) => a + b, 0) / SPRING_POINTS.length;
      return average + abilityAmount(seat, "spring_points") + AWARD_HOPE;
    }
    case "encounter":
      return 3 + gainValue(seat.coins, abilityAmount(seat, "encounter_coins")) + AWARD_HOPE;
    case "market":
      return marketValue(seat);
    case "temple":
      return bestOffer(seat);
    default: {
      const part = seat.parts[kind] + 1;
      // Later parts are worth more, so the first ones are also an investment.
      return part > VIEW_PARTS[kind] ? 0 : part + abilityAmount(seat, "view_points") + 1;
    }
  }
}

export function scoreMove(state: State, seat: Seat, option: MoveOption): number {
  return stopValue(state, seat, option) - (option.position - seat.position - 1) * SKIP_COST;
}

/** Every affordable subset of the cards on display. */
const subsets = (ids: readonly string[]): string[][] =>
  ids.reduce<string[][]>((all, id) => [...all, ...all.map((set) => [...set, id])], [[]]);

function basketValue(seat: Seat, ids: readonly string[]): number {
  const owned = [...seat.itemIds];
  let points = 0;
  for (const id of ids) {
    points += souvenirValue(owned, id) + abilityAmount(seat, "souvenir_points") + AWARD_HOPE;
    owned.push(id);
  }
  const cost = ids.reduce((sum, id) => sum + (souvenirInfo(id)?.cost ?? 0), 0);
  return cost > seat.coins ? -Infinity : points - spendCost(seat.coins, cost);
}

type Draw = (what: string) => number;

function best<T>(options: readonly T[], value: (option: T) => number, name: (option: T) => string, draw: Draw) {
  return options
    .map((option) => ({ option, score: value(option) + draw(name(option)) * BOT_NOISE }))
    .sort((a, b) => b.score - a.score)[0]?.option;
}

function decideStop(state: State, seat: Seat, draw: Draw): Input | null {
  const decision = state.decision;
  if (decision?.kind === "market") {
    const basket = best(subsets(decision.itemIds), (ids) => basketValue(seat, ids), (ids) => ids.join(), draw);
    return { type: "buy", itemIds: basket ?? [] };
  }
  if (decision?.kind === "temple") {
    const offers = Array.from({ length: decision.max - TEMPLE_MIN + 1 }, (_, i) => TEMPLE_MIN + i);
    return { type: "offer", coins: best(offers, (n) => offerValue(seat, n), String, draw) ?? TEMPLE_MIN };
  }
  if (decision?.kind !== "meal") return null;
  const dishes = [null, ...decision.dishes.filter((d) => !d.blocked)];
  const dish = best(dishes, (d) => (d ? dishValue(seat, d) : 0), (d) => d?.dishId ?? "none", draw);
  return { type: "eat", dishId: dish?.dishId ?? null };
}

function chooseInput(state: State, seat: Seat, draw: Draw): Input | null {
  if (state.phase === "pick") {
    if (seat.travelerId !== null) return null;
    const travelerId = best(seat.offers, () => 0, String, draw);
    return travelerId ? { type: "pick", travelerId } : null;
  }
  if (state.turnId !== seat.playerId) return null;
  if (state.phase === "decide") return decideStop(state, seat, draw);
  if (state.phase !== "move") return null;
  const open = moveOptions(state, seat.playerId).filter((o) => !o.blocked);
  const option = best(open, (o) => scoreMove(state, seat, o), (o) => String(o.position), draw);
  return option ? { type: "move", position: option.position } : null;
}

export function decideBot(state: State, id: string, random: () => number): BotPlan<Input> | null {
  const seat = seatOf(state, id);
  if (!seat || seat.removed) return null;
  const key = `${state.phase}:${state.stepSeq}`;
  const draw: Draw = (what) => rollOnce(state, `${key}:${id}:${what}`, random);
  const input = chooseInput(state, seat, draw);
  return input && { key, delayMs: between(BOT_MIN_MS, BOT_MAX_MS, draw("delay")), input };
}
