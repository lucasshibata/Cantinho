/** Entry points of the rules: setup, inputs, the clock, connections and departures. */
import {
  PROPERTIES,
  STANDARD_LAYOUT,
  levelCost,
  redeemCost,
  shuffled,
  shuffledLayout,
  spaceOn,
  type Deck,
} from "./board";
import { DECKS, jailCardIndex } from "./cards";
import {
  AUCTION_BID_MS,
  AUCTION_MS,
  BID_RAISES,
  CASH_CHOICES,
  HOTEL,
  JAIL_ATTEMPTS,
  JAIL_FEE,
  MAX_DOUBLES,
  MINUTES_CHOICES,
  ORDER_MS,
  PICK_MS,
  REVEAL_MS,
  ROLL_MS,
  TOKENS,
} from "./constants";
import {
  addLog,
  afterBankruptcy,
  checkDebt,
  closeAuction,
  endTurnWith,
  finish,
  isOver,
  liquidate,
  mortgage,
  pump,
  resumeTask,
  sellLevel,
  setWait,
  startTurn,
  surrender,
  type Ctx,
} from "./flow";
import { blockedReason, holdingAt, playingSeat, seatOf } from "./property";
import { money } from "./text";
import { closePickIfDone, drawTokens, pickToken } from "./tokens";
import { answer, closeTrade, counter, propose } from "./trade";
import type { Goods, Input, MatchOptions, Phase, Seat, State, Task } from "./types";

export { deadline, type Ctx } from "./flow";

export type Result = { ok: true } | { ok: false; error: string };

export const DEFAULT_OPTIONS: MatchOptions = {
  minutes: MINUTES_CHOICES[0],
  startCash: CASH_CHOICES[0],
  auction: true,
  pot: false,
  shuffle: true,
  clock: true,
};

export function createInitialState(players: readonly { id: string; bot: boolean }[]): State {
  const options = { ...DEFAULT_OPTIONS };
  const ordered = (deck: Deck) => DECKS[deck].map((_, i) => i);
  return {
    phase: "setup",
    pickDone: false,
    options,
    seats: players.map((p): Seat => ({
      playerId: p.id,
      bot: p.bot,
      token: null,
      cash: options.startCash,
      position: 0,
      jailed: false,
      attempts: 0,
      jailCards: [],
      out: null,
      outOrder: 0,
    })),
    layout: [...STANDARD_LAYOUT],
    holdings: Object.fromEntries(
      PROPERTIES.map((p) => [p.id, { ownerId: null, level: 0, mortgaged: false }]),
    ),
    decks: { manchete: ordered("manchete"), envelope: ordered("envelope") },
    turnId: players[0]?.id ?? "",
    round: 1,
    doubles: 0,
    proposals: 0,
    again: false,
    dice: null,
    rollSeq: 0,
    tasks: [],
    actorId: null,
    stepSeq: 0,
    endsAt: null,
    limitMs: 0,
    droppedAt: null,
    auction: null,
    trade: null,
    debt: null,
    seq: 0,
    pot: 0,
    motion: null,
    card: null,
    matchEndsAt: null,
    lastRound: false,
    log: [],
    logSeq: 0,
  };
}

/* Untrusted input */

const MAX_AMOUNT = 1_000_000_000;
/** All the properties of one board. */
const MAX_GOODS = STANDARD_LAYOUT.filter((id) => PROPERTIES.some((p) => p.id === id)).length;
const PROPERTY_IDS = new Set(PROPERTIES.map((p) => p.id));

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown, max = MAX_AMOUNT): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const isPropertyId = (v: unknown): v is number => typeof v === "number" && PROPERTY_IDS.has(v);
const isOneOf = <T>(choices: readonly T[], v: unknown): v is T => choices.includes(v as T);

function parseGoods(raw: unknown): Goods | null {
  if (!isObject(raw)) return null;
  const { cash, properties, jailCards } = raw;
  if (!isInt(cash) || !isInt(jailCards, 2)) return null;
  if (
    !Array.isArray(properties) ||
    properties.length > MAX_GOODS ||
    !properties.every(isPropertyId)
  )
    return null;
  return { cash, jailCards, properties: [...properties] };
}

function parseOptions(raw: unknown): Partial<MatchOptions> | null {
  if (!isObject(raw)) return null;
  const options: Partial<MatchOptions> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === "minutes" && isOneOf(MINUTES_CHOICES, value)) options.minutes = value;
    else if (key === "startCash" && isOneOf(CASH_CHOICES, value)) options.startCash = value;
    else if ((key === "auction" || key === "pot" || key === "shuffle" || key === "clock") && typeof value === "boolean")
      options[key] = value;
    else return null;
  }
  return options;
}

export function parseInput(raw: unknown): Input | null {
  if (!isObject(raw)) return null;
  const { type } = raw;
  switch (type) {
    case "start":
    case "roll":
    case "jail_pay":
    case "jail_card":
    case "buy":
    case "decline":
    case "liquidate":
    case "end":
    case "quit":
      return { type };
    case "set_options": {
      const options = parseOptions(raw.options);
      return options && { type, options };
    }
    case "pick":
      return isInt(raw.token, TOKENS.length - 1) ? { type, token: raw.token } : null;
    case "bid":
      return isInt(raw.price) && isOneOf<number>(BID_RAISES, raw.raise)
        ? { type, price: raw.price, raise: raw.raise as number }
        : null;
    case "build":
    case "sell":
      return isPropertyId(raw.property) && isInt(raw.level, HOTEL)
        ? { type, property: raw.property, level: raw.level }
        : null;
    case "mortgage":
    case "redeem":
      return isPropertyId(raw.property) ? { type, property: raw.property } : null;
    case "propose": {
      const give = parseGoods(raw.give);
      const want = parseGoods(raw.want);
      const { toId } = raw;
      return typeof toId === "string" && toId.length > 0 && toId.length <= 64 && give && want
        ? { type, toId, give, want }
        : null;
    }
    case "counter": {
      const give = parseGoods(raw.give);
      const want = parseGoods(raw.want);
      return isInt(raw.tradeId) && give && want ? { type, tradeId: raw.tradeId, give, want } : null;
    }
    case "answer":
      return isInt(raw.tradeId) && typeof raw.accept === "boolean"
        ? { type, tradeId: raw.tradeId, accept: raw.accept }
        : null;
    default:
      return null;
  }
}

/* Start */

/** The options are set: everybody chooses a piece before the match (and its clock) starts. */
function beginPick(state: State, ctx: Ctx): void {
  setWait(state, ctx, "pick", null, PICK_MS);
}

export function startMatch(state: State, ctx: Ctx): void {
  if (state.phase !== "setup" && state.phase !== "pick") return;
  drawTokens(state, () => ctx.random());
  state.pickDone = false;
  state.seats = shuffled(state.seats, () => ctx.random());
  for (const seat of state.seats) seat.cash = state.options.startCash;
  for (const deck of ["manchete", "envelope"] as const)
    state.decks[deck] = shuffled(state.decks[deck], () => ctx.random());
  if (state.options.shuffle) state.layout = shuffledLayout(() => ctx.random());
  state.turnId = state.seats[0]?.playerId ?? "";
  state.matchEndsAt =
    state.options.minutes === null ? null : ctx.now + state.options.minutes * 60_000;
  setWait(state, ctx, "order", null, ORDER_MS);
}

/* Turn actions */

const OK: Result = { ok: true };
const refuse = (error: string): Result => ({ ok: false, error });
const NOT_NOW = "Não dá para fazer isso agora";
const fromError = (error: string | null): Result => (error === null ? OK : refuse(error));

const die = (ctx: Ctx) => 1 + Math.floor(ctx.random() * 6);

function rollDice(state: State, ctx: Ctx, seat: Seat): void {
  const dice: [number, number] = [die(ctx), die(ctx)];
  state.dice = dice;
  state.rollSeq++;
  const [a, b] = dice;
  const double = a === b;
  const head: Task[] = [{ type: "show", ms: REVEAL_MS }, { type: "rolled" }];
  const move: Task[] = [
    { type: "walk", steps: a + b },
    { type: "land", doubleRent: false },
  ];
  if (seat.jailed) {
    if (double)
      state.tasks = [
        ...head,
        { type: "leave_jail", how: "double" },
        ...move,
        { type: "after_roll", again: false },
      ];
    else if (++seat.attempts >= JAIL_ATTEMPTS) {
      const fee = {
        debtorId: seat.playerId,
        creditorIds: [],
        each: JAIL_FEE,
        reason: "jail" as const,
      };
      state.tasks = [
        ...head,
        { type: "pay", debt: fee },
        { type: "leave_jail", how: "fee" },
        ...move,
        { type: "after_roll", again: false },
      ];
    } else state.tasks = [...head, { type: "after_roll", again: false }];
  } else {
    if (double) state.doubles++;
    state.again = false;
    state.tasks =
      state.doubles >= MAX_DOUBLES
        ? [...head, { type: "arrest", why: "doubles" }]
        : [...head, ...move, { type: "after_roll", again: double }];
  }
  pump(state, ctx);
}

function leaveJail(state: State, ctx: Ctx, seat: Seat, how: "fee" | "card"): void {
  seat.jailed = false;
  seat.attempts = 0;
  addLog(state, { type: "freed", playerId: seat.playerId, how });
  setWait(state, ctx, "roll", seat.playerId, ROLL_MS);
}

function decline(state: State, ctx: Ctx, seat: Seat): void {
  if (state.options.auction) state.tasks.unshift({ type: "auction", property: spaceOn(state.layout, seat.position).id, declinedBy: seat.playerId });
  pump(state, ctx);
}

function endTurn(state: State, ctx: Ctx): void {
  state.tasks = [{ type: "next_turn" }];
  pump(state, ctx);
}

function bid(state: State, ctx: Ctx, seat: Seat, price: number, raise: number): Result {
  const auction = state.auction;
  if (state.phase !== "auction" || !auction) return refuse("O leilão acabou");
  if (price !== auction.price) return refuse("O lance já mudou");
  if (!(BID_RAISES as readonly number[]).includes(raise)) return refuse("Lance inválido");
  if (auction.leaderId === seat.playerId) return refuse("O maior lance já é seu");
  if (seat.cash < price + raise) return refuse(`Faltam ${money(price + raise - seat.cash)}`);
  auction.price = price + raise;
  auction.leaderId = seat.playerId;
  if (state.endsAt !== null && state.endsAt - ctx.now < AUCTION_BID_MS) {
    state.endsAt = ctx.now + AUCTION_BID_MS;
    state.stepSeq++;
  }
  return OK;
}

/** After money was raised during a debt. The clock goes on unless the debt is over. */
function recheckDebt(state: State, ctx: Ctx): void {
  if (state.phase !== "debt" || !checkDebt(state)) return;
  afterBankruptcy(state, ctx);
  pump(state, ctx);
}

function manage(
  state: State,
  ctx: Ctx,
  seat: Seat,
  input: Extract<Input, { property: number }>,
): Result {
  const blocked = blockedReason(state, seat.playerId, input.type, input.property);
  if (blocked) return refuse(blocked);
  const id = input.property;
  const holding = holdingAt(state, id);
  if ((input.type === "build" || input.type === "sell") && input.level !== holding.level) {
    return refuse("A propriedade mudou, confira e tente de novo");
  }
  if (input.type === "build") {
    holding.level++;
    seat.cash -= levelCost(id);
    addLog(state, { type: "built", playerId: seat.playerId, property: id, level: holding.level });
  } else if (input.type === "sell") sellLevel(state, seat, id);
  else if (input.type === "mortgage") mortgage(state, seat, id);
  else {
    holding.mortgaged = false;
    seat.cash -= redeemCost(id);
    addLog(state, { type: "redeemed", playerId: seat.playerId, property: id });
  }
  recheckDebt(state, ctx);
  return OK;
}

export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (state.phase === "final") return refuse("A partida acabou");
  if (input.type === "set_options" || input.type === "start") {
    if (state.phase !== "setup") return refuse("A partida já começou");
    if (ctx.configurerId !== playerId) return refuse("Só o VIP pode fazer isso");
    if (input.type === "start") beginPick(state, ctx);
    else {
      Object.assign(state.options, input.options);
      for (const s of state.seats) s.cash = state.options.startCash;
    }
    return OK;
  }
  if (input.type === "pick") return fromError(pickToken(state, ctx, playerId, input.token));
  const seat = playingSeat(state, playerId);
  if (!seat || state.phase === "setup" || (state.phase === "pick" && input.type !== "quit")) return refuse(NOT_NOW);
  const mine = state.actorId === playerId;
  switch (input.type) {
    case "roll": {
      const can =
        state.phase === "roll" || state.phase === "jail" || (state.phase === "free" && state.again);
      if (!mine || !can) return refuse(NOT_NOW);
      rollDice(state, ctx, seat);
      return OK;
    }
    case "jail_pay":
      if (!mine || state.phase !== "jail") return refuse(NOT_NOW);
      if (seat.cash < JAIL_FEE) return refuse(`Faltam ${money(JAIL_FEE - seat.cash)}`);
      seat.cash -= JAIL_FEE;
      leaveJail(state, ctx, seat, "fee");
      return OK;
    case "jail_card": {
      if (!mine || state.phase !== "jail") return refuse(NOT_NOW);
      const deck = seat.jailCards.shift();
      if (!deck) return refuse("Você não tem Saída Livre");
      state.decks[deck].push(jailCardIndex(deck));
      leaveJail(state, ctx, seat, "card");
      return OK;
    }
    case "buy": {
      if (!mine || state.phase !== "buy") return refuse(NOT_NOW);
      const space = spaceOn(state.layout, seat.position);
      if (!("price" in space)) return refuse(NOT_NOW);
      if (seat.cash < space.price) return refuse(`Faltam ${money(space.price - seat.cash)}`);
      seat.cash -= space.price;
      holdingAt(state, space.id).ownerId = playerId;
      addLog(state, {
        type: "bought",
        playerId,
        property: space.id,
        price: space.price,
        auction: false,
        commission: null,
      });
      pump(state, ctx);
      return OK;
    }
    case "decline":
      if (!mine || state.phase !== "buy") return refuse(NOT_NOW);
      decline(state, ctx, seat);
      return OK;
    case "end":
      if (!mine || state.phase !== "free") return refuse(NOT_NOW);
      if (state.again) return refuse("Você tirou dupla: role de novo");
      endTurn(state, ctx);
      return OK;
    case "bid":
      return bid(state, ctx, seat, input.price, input.raise);
    case "build":
    case "sell":
    case "mortgage":
    case "redeem":
      return manage(state, ctx, seat, input);
    case "propose":
      return fromError(propose(state, ctx, playerId, input.toId, input.give, input.want));
    case "counter":
      return fromError(counter(state, ctx, playerId, input.tradeId, input.give, input.want));
    case "answer":
      return fromError(answer(state, ctx, playerId, input.tradeId, input.accept));
    case "liquidate":
      if (!mine || state.phase !== "debt") return refuse(NOT_NOW);
      liquidate(state, ctx);
      return OK;
    case "quit":
      removePlayer(state, playerId, ctx);
      return OK;
  }
}

/** What happens when the clock of the current step runs out. */
export function onTimeout(state: State, ctx: Ctx): void {
  const seat = state.actorId === null ? undefined : playingSeat(state, state.actorId);
  switch (state.phase) {
    case "pick":
      if (state.pickDone) startMatch(state, ctx);
      else {
        drawTokens(state, () => ctx.random());
        closePickIfDone(state, ctx);
      }
      break;
    case "order":
      if (state.tasks.length === 0) startTurn(state, ctx, state.turnId);
      else pump(state, ctx);
      break;
    case "show":
      pump(state, ctx);
      break;
    case "jail":
    case "roll":
      if (seat) rollDice(state, ctx, seat);
      break;
    case "buy":
      if (seat) decline(state, ctx, seat);
      break;
    case "free":
      if (seat && state.again) rollDice(state, ctx, seat);
      else endTurn(state, ctx);
      break;
    case "auction":
      closeAuction(state, ctx);
      break;
    case "trade":
      closeTrade(state, ctx, false);
      break;
    case "debt":
      liquidate(state, ctx);
      break;
  }
}

export function setConnected(
  state: State,
  playerId: string,
  connected: boolean,
  now: number,
): void {
  if (state.actorId !== playerId || seatOf(state, playerId)?.bot) return;
  if (connected) state.droppedAt = null;
  else state.droppedAt ??= now;
}

/** Phases in which one player is deciding something. */
const DECISIONS: readonly Phase[] = ["jail", "roll", "buy", "free", "trade", "debt"];

/** Gave up or left the room: bankruptcy to the bank, without a place. */
export function removePlayer(state: State, playerId: string, ctx: Ctx): void {
  if (state.phase === "final") return;
  if (state.phase === "setup" || state.phase === "pick") {
    state.seats = state.seats.filter((s) => s.playerId !== playerId);
    if (state.seats.length <= 1) finish(state, ctx);
    else closePickIfDone(state, ctx);
    return;
  }
  const seat = playingSeat(state, playerId);
  if (!seat) return;

  const trade = state.trade;
  if (trade && (trade.proposerId === playerId || trade.responderId === playerId))
    state.trade = null;
  const debt = state.debt;
  if (debt?.debtorId === playerId) state.debt = null;
  else if (debt?.creditorIds.includes(playerId)) {
    debt.creditorIds = debt.creditorIds.filter((id) => id !== playerId);
    if (debt.creditorIds.length === 0) state.debt = null;
  }
  const auction = state.auction;
  const restart = auction?.leaderId === playerId;
  if (auction && restart) {
    auction.price = 0;
    auction.leaderId = null;
  }

  addLog(state, { type: "quit", playerId });
  const auctions = surrender(state, seat, "quit");
  if (isOver(state)) return finish(state, ctx);

  const wasTurn = state.turnId === playerId;
  if (wasTurn) endTurnWith(state, []);
  if (restart) setWait(state, ctx, "auction", null, AUCTION_MS);

  const deciding = DECISIONS.includes(state.phase);
  const gone =
    deciding &&
    (state.actorId === playerId ||
      (state.phase === "trade" && !state.trade) ||
      (state.phase === "debt" && !state.debt));
  // Somebody else's decision waits for the auctions and comes back with its clock.
  if (deciding && !gone && auctions.length > 0)
    state.tasks.unshift(...auctions, resumeTask(state, ctx));
  else state.tasks.unshift(...auctions);

  if (gone || (deciding && auctions.length > 0)) pump(state, ctx);
  else recheckDebt(state, ctx);
}

/** Nobody left to play for: the match ends where it is. */
export function endMatch(state: State, ctx: Ctx): void {
  if (state.phase !== "final") finish(state, ctx);
}
