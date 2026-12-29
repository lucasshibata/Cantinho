/** Bot brain: only reads what a player sees (the board, the money and its own offers). */
import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  PROPERTIES,
  levelCost,
  mortgageValue,
  propertyAt,
  redeemCost,
  siblings,
  spaceOn,
} from "./board";
import {
  BID_RAISES,
  BOT_BID_MAX_MS,
  BOT_BID_MIN_MS,
  BOT_MAX_MS,
  BOT_MIN_MS,
  BOT_PICK_MAX_MS,
  BOT_PICK_MIN_MS,
  BOT_RESERVE,
  JAIL_FEE,
  TOKENS,
} from "./constants";
import { blockedReason, holdingAt, ownedBy, playingSeat, rentFor } from "./property";
import { freeTokens } from "./tokens";
import type { Goods, Input, State, Trade } from "./types";

/** Above this many free properties it is worth leaving jail quickly. */
const EARLY_UNOWNED = 9;
/** A rent this high on the board makes jail a comfortable place. */
const DANGER_RENT = 300;
/** A bid limit goes from this part of the price... */
const BID_LOW = 0.6;
/** ...to this one, before the group bonuses. */
const BID_HIGH = 1.15;
const BONUS_COMPLETE = 1.6;
const BONUS_ADVANCE = 1.2;

/** How much the property matters to the player: completes the group, adds to it, or neither. */
function groupStep(state: State, id: string, property: number): "complete" | "advance" | "none" {
  const others = siblings(property).filter((p) => p.id !== property);
  const mine = others.filter((p) => holdingAt(state, p.id).ownerId === id).length;
  if (mine === others.length) return "complete";
  return mine > 0 ? "advance" : "none";
}

const RESERVE = { complete: 0, advance: BOT_RESERVE / 2, none: BOT_RESERVE };
const BONUS = { complete: BONUS_COMPLETE, advance: BONUS_ADVANCE, none: 1 };

/** One building or redemption at a time, keeping a reserve. */
function manageInput(state: State, id: string, cash: number): Input | null {
  const owned = ownedBy(state, id);
  const build = owned
    .filter(
      (p) =>
        blockedReason(state, id, "build", p.id) === null && cash - levelCost(p.id) >= BOT_RESERVE,
    )
    .sort(
      (a, b) => holdingAt(state, a.id).level - holdingAt(state, b.id).level || b.price - a.price,
    )[0];
  if (build) return { type: "build", property: build.id, level: holdingAt(state, build.id).level };
  const redeem = owned
    .filter(
      (p) =>
        blockedReason(state, id, "redeem", p.id) === null &&
        cash - redeemCost(p.id) >= BOT_RESERVE * 2,
    )
    .sort((a, b) => b.price - a.price)[0];
  return redeem ? { type: "redeem", property: redeem.id } : null;
}

function jailInput(state: State, cash: number, cards: number, id: string): Input {
  const unowned = PROPERTIES.filter((p) => state.layout.includes(p.id) && holdingAt(state, p.id).ownerId === null).length;
  const dangerous = PROPERTIES.some((s) => {
    const owner = holdingAt(state, s.id).ownerId;
    return owner !== null && owner !== id && rentFor(state, s.id, [3, 4]) >= DANGER_RENT;
  });
  if (unowned > EARLY_UNOWNED || !dangerous) {
    if (cards > 0) return { type: "jail_card" };
    if (unowned > EARLY_UNOWNED && cash >= JAIL_FEE + BOT_RESERVE) return { type: "jail_pay" };
  }
  return { type: "roll" };
}

/** Value of one side of a trade for who receives it. */
function goodsValue(state: State, receiverId: string, goods: Goods): number {
  let value = goods.cash + goods.jailCards * JAIL_FEE;
  const owns = (property: number) =>
    holdingAt(state, property).ownerId === receiverId || goods.properties.includes(property);
  for (const id of goods.properties) {
    const property = propertyAt(id);
    const base = holdingAt(state, id).mortgaged ? mortgageValue(id) : property.price;
    const complete = siblings(id).every((p) => owns(p.id));
    // A complete color is worth much more than its parts: it can be built on.
    value +=
      base * (complete && property.kind === "lot" ? 3 : BONUS[groupStep(state, receiverId, id)]);
  }
  return value;
}

/** What giving the goods away costs, breaking a complete group included. */
function lossValue(state: State, ownerId: string, goods: Goods): number {
  let value = goods.cash + goods.jailCards * JAIL_FEE;
  for (const id of goods.properties) {
    const complete = siblings(id).every((p) => holdingAt(state, p.id).ownerId === ownerId);
    value += propertyAt(id).price * (complete ? 3 : BONUS[groupStep(state, ownerId, id)]);
  }
  return value;
}

/** The responder's view: gains more than it loses and than the other side gets out of it. */
export function acceptsTrade(state: State, trade: Trade): boolean {
  const gain = goodsValue(state, trade.responderId, trade.give);
  const loss = lossValue(state, trade.responderId, trade.want);
  const theirGain =
    goodsValue(state, trade.proposerId, trade.want) -
    lossValue(state, trade.proposerId, trade.give);
  return gain >= loss * 1.1 && gain - loss >= theirGain * 0.5;
}

export function decideBot(state: State, id: string, random: () => number): BotPlan<Input> | null {
  const seat = playingSeat(state, id);
  if (!seat) return null;
  const draw = (what: string) => rollOnce(state, `${id}:${what}`, random);
  const plan = (key: string, input: Input, min = BOT_MIN_MS, max = BOT_MAX_MS): BotPlan<Input> => ({
    key,
    delayMs: between(min, max, draw(`t:${key}`)),
    input,
  });

  if (state.phase === "pick") {
    if (state.pickDone || seat.token !== null) return null;
    const free = freeTokens(state);
    // The first free one from a favorite on: the plan only changes when somebody takes it.
    const favorite = Math.floor(draw("token") * TOKENS.length);
    const token = free.find((i) => i >= favorite) ?? free[0];
    return token === undefined ? null : plan(`pick:${token}`, { type: "pick", token }, BOT_PICK_MIN_MS, BOT_PICK_MAX_MS);
  }

  if (state.phase === "auction") {
    const auction = state.auction;
    if (!auction || auction.leaderId === id) return null;
    // One personal limit per auction (stable while the roll count doesn't change).
    const step = groupStep(state, id, auction.property);
    const luck = between(BID_LOW, BID_HIGH, draw(`value:${auction.property}:${state.rollSeq}`));
    const value = propertyAt(auction.property).price * luck * BONUS[step];
    const limit = Math.min(value, seat.cash - RESERVE[step]);
    const room = limit - auction.price;
    const raise = [...BID_RAISES].reverse().find((r) => r * 3 <= room) ?? BID_RAISES[0];
    if (auction.price + raise > limit) return null;
    const key = `bid:${auction.property}:${state.rollSeq}:${auction.price}`;
    return plan(key, { type: "bid", price: auction.price, raise }, BOT_BID_MIN_MS, BOT_BID_MAX_MS);
  }

  if (state.actorId !== id) return null;
  const key = `${state.phase}:${state.stepSeq}`;
  switch (state.phase) {
    case "debt":
      return plan(key, { type: "liquidate" });
    case "trade":
      return state.trade
        ? plan(key, {
            type: "answer",
            tradeId: state.trade.id,
            accept: acceptsTrade(state, state.trade),
          })
        : null;
    case "buy": {
      const property = propertyAt(spaceOn(state.layout, seat.position).id);
      const keep = RESERVE[groupStep(state, id, property.id)];
      return plan(key, { type: seat.cash - property.price >= keep ? "buy" : "decline" });
    }
    case "jail":
    case "roll":
    case "free": {
      const manage = manageInput(state, id, seat.cash);
      if (manage) return plan(`${key}:${JSON.stringify(manage)}`, manage);
      if (state.phase === "jail")
        return plan(key, jailInput(state, seat.cash, seat.jailCards.length, id));
      if (state.phase === "free" && !state.again) return plan(key, { type: "end" });
      return plan(key, { type: "roll" });
    }
    default:
      return null;
  }
}
