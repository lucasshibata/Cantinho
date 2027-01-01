import {
  CATEGORIES,
  DISHES,
  ENCOUNTER_FALLBACK_POINTS,
  EXTRA_DISHES,
  MARKET_SIZE,
  MEAL_POINTS,
  PATH,
  RICE_COINS,
  SET_POINTS,
  SHOW_ENCOUNTER_MS,
  SHOW_MS,
  SPRING_POINTS,
  TEMPLE_MAX,
  TEMPLE_MIN,
  TEMPLE_POINTS_PER_COIN,
  VIEW_PARTS,
  dishInfo,
  encounterInfo,
  souvenirInfo,
  type Ability,
  type EncounterEffect,
  type ViewKind,
} from "./config";
import { abilityAmount, seatOf } from "./queries";
import { shuffle, type Seat, type State } from "./state";
import type { MenuDish, Outcome } from "./types";
import { enter, type Ctx, type Result, OK, refuse } from "./flow";

/* What happens when a piece arrives, and the three answers (buy, offer, eat). */

/** The ability of this kind, marked in the outcome when it does something. */
function bonus(seat: Seat, kind: Ability["kind"], outcome: Outcome): number {
  const amount = abilityAmount(seat, kind);
  if (amount > 0) outcome.ability = true;
  return amount;
}

function addCoins(seat: Seat, outcome: Outcome, coins: number): void {
  seat.coins += coins;
  outcome.coins += coins;
}

function addPoints(seat: Seat, outcome: Outcome, points: number): void {
  seat.points += points;
  outcome.points += points;
}

/** Points of adding this souvenir: it enters the first set still lacking its category. */
export function souvenirValue(itemIds: readonly string[], itemId: string): number {
  const category = souvenirInfo(itemId)?.category;
  if (!category) return 0;
  const count = (c: string) => itemIds.filter((id) => souvenirInfo(id)?.category === c).length;
  const set = count(category);
  const inSet = CATEGORIES.filter((c) => c !== category && count(c) > set).length;
  return SET_POINTS[inSet] ?? 0;
}

function gainSouvenir(seat: Seat, outcome: Outcome, itemId: string): void {
  addPoints(seat, outcome, souvenirValue(seat.itemIds, itemId));
  seat.itemIds.push(itemId);
  outcome.itemIds.push(itemId);
}

/** Top card of a deck, reshuffling the discard when it runs out. */
function draw(deck: string[], discard: string[], random: () => number): string | undefined {
  if (deck.length === 0) deck.push(...shuffle(discard.splice(0), random));
  return deck.shift();
}

function revealPart(state: State, seat: Seat, view: ViewKind, outcome: Outcome): void {
  if (seat.parts[view] >= VIEW_PARTS[view]) return;
  const part = ++seat.parts[view];
  addPoints(seat, outcome, part + bonus(seat, "view_points", outcome));
  outcome.part = { view, part };
  if (part === VIEW_PARTS[view] && state.firstToFinish[view] === null) {
    state.firstToFinish[view] = seat.playerId;
    outcome.firstToFinish = true;
  }
}

function applyEffect(state: State, seat: Seat, effect: EncounterEffect, outcome: Outcome, ctx: Ctx): void {
  if (effect.kind === "coins") return addCoins(seat, outcome, effect.amount);
  if (effect.kind === "points") return addPoints(seat, outcome, effect.amount);
  if (effect.kind === "souvenir") {
    const item = draw(state.souvenirDeck, state.souvenirDiscard, ctx.random);
    if (item) return gainSouvenir(seat, outcome, item);
  } else if (seat.parts[effect.view] < VIEW_PARTS[effect.view]) {
    return revealPart(state, seat, effect.view, outcome);
  }
  addPoints(seat, outcome, ENCOUNTER_FALLBACK_POINTS);
}

function meet(state: State, seat: Seat, outcome: Outcome, ctx: Ctx): void {
  const id = draw(state.encounterDeck, state.encounterDiscard, ctx.random);
  const card = encounterInfo(id ?? "");
  if (!card) return;
  state.encounterDiscard.push(card.id);
  seat.encounters++;
  outcome.encounterId = card.id;
  applyEffect(state, seat, card.effect, outcome, ctx);
  const extra = bonus(seat, "encounter_coins", outcome);
  addCoins(seat, outcome, extra);
}

/** New dishes first; the ones of earlier inns only to complete the menu. */
function drawMenu(state: State, ctx: Ctx): string[] {
  const ids = DISHES.map((d) => d.id);
  const fresh = shuffle(ids.filter((id) => !state.usedDishIds.includes(id)), ctx.random);
  const used = shuffle(ids.filter((id) => state.usedDishIds.includes(id)), ctx.random);
  const menu = [...fresh, ...used].slice(0, state.startCount + EXTRA_DISHES);
  state.usedDishIds = [...new Set([...state.usedDishIds, ...menu])];
  return menu;
}

export function mealCost(seat: Seat, dishId: string): number {
  return Math.max(0, (dishInfo(dishId)?.cost ?? 0) - abilityAmount(seat, "meal_discount"));
}

function menuFor(seat: Seat, menu: readonly string[]): MenuDish[] {
  return menu.map((dishId) => {
    const cost = mealCost(seat, dishId);
    const blocked = seat.dishIds.includes(dishId) ? "eaten" : cost > seat.coins ? "no_coins" : null;
    return { dishId, cost, blocked };
  });
}

function arriveAtInn(state: State, seat: Seat, outcome: Outcome, ctx: Ctx): void {
  let menu = state.menus[seat.position];
  if (!menu) {
    addCoins(seat, outcome, bonus(seat, "first_inn_coins", outcome));
    menu = drawMenu(state, ctx);
    state.menus[seat.position] = menu;
  }
  state.decision = { kind: "meal", dishes: menuFor(seat, menu) };
}

function arriveAtMarket(state: State, seat: Seat, outcome: Outcome, ctx: Ctx): void {
  addCoins(seat, outcome, bonus(seat, "market_coins", outcome));
  const itemIds: string[] = [];
  while (itemIds.length < MARKET_SIZE) {
    const item = draw(state.souvenirDeck, state.souvenirDiscard, ctx.random);
    if (!item) break;
    itemIds.push(item);
  }
  if (itemIds.length > 0) state.decision = { kind: "market", itemIds };
}

function resolveSpace(state: State, seat: Seat, outcome: Outcome, ctx: Ctx): void {
  const kind = outcome.kind;
  switch (kind) {
    case "village":
      return;
    case "rice":
      return addCoins(seat, outcome, RICE_COINS + bonus(seat, "rice_coins", outcome));
    case "spring": {
      const roll = SPRING_POINTS[Math.floor(ctx.random() * SPRING_POINTS.length)] ?? SPRING_POINTS[0];
      seat.springs++;
      return addPoints(seat, outcome, roll + bonus(seat, "spring_points", outcome));
    }
    case "encounter":
      return meet(state, seat, outcome, ctx);
    case "market":
      return arriveAtMarket(state, seat, outcome, ctx);
    case "temple":
      if (seat.coins >= TEMPLE_MIN) state.decision = { kind: "temple", max: Math.min(TEMPLE_MAX, seat.coins) };
      return;
    case "inn":
      return arriveAtInn(state, seat, outcome, ctx);
    default:
      return revealPart(state, seat, kind, outcome);
  }
}

function showStop(state: State, ctx: Ctx): void {
  const outcome = state.outcome;
  if (!outcome) return;
  state.decision = null;
  enter(state, "show", outcome.kind === "encounter" ? SHOW_ENCOUNTER_MS : SHOW_MS, ctx);
  state.events.push({ type: "outcome", outcome });
}

/** The walk ended: apply the space, then wait for an answer or show what happened. */
export function arrive(state: State, ctx: Ctx): void {
  const seat = seatOf(state, state.turnId);
  if (!seat) return;
  const outcome: Outcome = {
    seq: ++state.outcomeSeq,
    playerId: seat.playerId,
    position: seat.position,
    kind: PATH[seat.position]?.kind ?? "inn",
    coins: 0,
    points: 0,
    itemIds: [],
    dishId: null,
    encounterId: null,
    offered: 0,
    part: null,
    firstToFinish: false,
    ability: false,
  };
  state.walk = null;
  state.outcome = outcome;
  resolveSpace(state, seat, outcome, ctx);
  if (state.decision) enter(state, "decide", null, ctx);
  else showStop(state, ctx);
}

export function buy(state: State, seat: Seat, itemIds: readonly string[], ctx: Ctx): Result {
  const { decision, outcome } = state;
  if (decision?.kind !== "market" || !outcome) return refuse("Não há mercado agora.");
  if (itemIds.some((id) => !decision.itemIds.includes(id))) return refuse("Essa lembrança não está à venda.");
  const cost = itemIds.reduce((sum, id) => sum + (souvenirInfo(id)?.cost ?? 0), 0);
  if (cost > seat.coins) return refuse("Moedas insuficientes.");
  addCoins(seat, outcome, -cost);
  for (const id of itemIds) {
    gainSouvenir(seat, outcome, id);
    addPoints(seat, outcome, bonus(seat, "souvenir_points", outcome));
  }
  state.souvenirDiscard.push(...decision.itemIds.filter((id) => !itemIds.includes(id)));
  showStop(state, ctx);
  return OK;
}

export function offer(state: State, seat: Seat, coins: number, ctx: Ctx): Result {
  const { decision, outcome } = state;
  if (decision?.kind !== "temple" || !outcome) return refuse("Não há oferenda agora.");
  if (coins < TEMPLE_MIN || coins > decision.max) return refuse("Essa quantidade de moedas não vale.");
  addCoins(seat, outcome, -coins);
  outcome.offered = coins + bonus(seat, "temple_gift", outcome);
  seat.offered += outcome.offered;
  addPoints(seat, outcome, outcome.offered * TEMPLE_POINTS_PER_COIN);
  showStop(state, ctx);
  return OK;
}

export function eat(state: State, seat: Seat, dishId: string | null, ctx: Ctx): Result {
  const { decision, outcome } = state;
  if (decision?.kind !== "meal" || !outcome) return refuse("Não há refeição agora.");
  if (dishId !== null) {
    const dish = decision.dishes.find((d) => d.dishId === dishId);
    if (!dish) return refuse("Esse prato não está no cardápio.");
    if (dish.blocked === "eaten") return refuse("Você já comeu esse prato na viagem.");
    if (dish.blocked) return refuse("Moedas insuficientes.");
    bonus(seat, "meal_discount", outcome);
    addCoins(seat, outcome, -dish.cost);
    seat.mealSpent += dish.cost;
    seat.dishIds.push(dishId);
    outcome.dishId = dishId;
    addPoints(seat, outcome, MEAL_POINTS + bonus(seat, "meal_points", outcome));
    state.menus[seat.position] = (state.menus[seat.position] ?? []).filter((id) => id !== dishId);
  }
  showStop(state, ctx);
  return OK;
}
