/** The engine: waits, the task queue, turns, money owed, auctions, bankruptcy and the end. */
import {
  JAIL,
  dearestOf,
  levelCost,
  mortgageValue,
  nextTerminal,
  pathFrom,
  siblings,
  spaceOn,
  stepsTo,
  type Deck,
} from "./board";
import { cardAt, jailCardIndex } from "./cards";
import {
  ARREST_MS,
  AUCTION_MS,
  AUCTION_RESULT_MS,
  BUY_MS,
  CARD_MS,
  DEBT_MS,
  DROPPED_MS,
  FINAL_MS,
  FREE_MS,
  HOTEL,
  JAIL_MS,
  LAND_MS,
  LOG_SIZE,
  MAX_PROPOSALS,
  ROLL_MS,
  SALARY,
  walkStepMs,
  auctionCommission,
} from "./constants";
import {
  debtTotal,
  groupHasBuildings,
  holdingAt,
  maxRaise,
  othersAfter,
  ownedBy,
  playingSeat,
  playingSeats,
  rentFor,
  seatOf,
} from "./property";
import type { Debt, GameEvent, Phase, Seat, State, Task } from "./types";

/** What the rules need from outside, at the moment of the change. */
export interface Ctx {
  now: number;
  random(): number;
  /** Who may change the options and start (the VIP). */
  configurerId: string | null;
  isConnected(playerId: string): boolean;
}

export function addLog(state: State, event: GameEvent): void {
  state.log.push({ ...event, seq: ++state.logSeq });
  if (state.log.length > LOG_SIZE) state.log.splice(0, state.log.length - LOG_SIZE);
}

/* Waits */

/** These have a clock even with the limits turned off. */
const ALWAYS_TIMED: readonly Phase[] = ["pick", "order", "show", "auction", "final"];

/** `leftMs`: what was left of an interrupted clock. */
export function setWait(
  state: State,
  ctx: Ctx,
  phase: Phase,
  actorId: string | null,
  limitMs: number,
  leftMs?: number,
): void {
  state.stepSeq++;
  state.phase = phase;
  state.actorId = actorId;
  state.limitMs = limitMs;
  const timed = state.options.clock || ALWAYS_TIMED.includes(phase);
  state.endsAt = timed ? ctx.now + (leftMs ?? limitMs) : null;
  const bot = actorId !== null && seatOf(state, actorId)?.bot === true;
  state.droppedAt = actorId !== null && !bot && !ctx.isConnected(actorId) ? ctx.now : null;
}

/** When the clock acts by itself; null = only the player can. */
export function deadline(state: State): number | null {
  if (state.droppedAt === null) return state.endsAt;
  const dropped = state.droppedAt + DROPPED_MS;
  return state.endsAt === null ? dropped : Math.min(state.endsAt, dropped);
}

/** The current decision, to go back to it later with the time that was left. */
export function resumeTask(state: State, ctx: Ctx): Task {
  return {
    type: "resume",
    phase: state.phase,
    actorId: state.actorId,
    leftMs: state.endsAt === null ? null : Math.max(0, state.endsAt - ctx.now),
    limitMs: state.limitMs,
  };
}

/* Queue */

/** Runs the queue until a task waits for somebody (or an animation), or the match ends. */
export function pump(state: State, ctx: Ctx): void {
  while (state.phase !== "final") {
    const task = state.tasks.shift() ?? { type: "next_turn" };
    if (run(state, ctx, task)) return;
  }
}

/** True when the task left the match waiting. */
function run(state: State, ctx: Ctx, task: Task): boolean {
  switch (task.type) {
    case "show":
      setWait(state, ctx, "show", null, task.ms);
      return true;
    case "rolled":
      rolled(state);
      return false;
    case "walk":
      walk(state, task.steps);
      return false;
    case "salary": {
      const seat = turnSeat(state);
      if (seat) {
        seat.cash += SALARY;
        addLog(state, { type: "salary", playerId: seat.playerId });
      }
      return false;
    }
    case "land":
      return land(state, ctx, task.doubleRent);
    case "card":
      cardEffect(state);
      return false;
    case "receive": {
      const seat = turnSeat(state);
      if (seat) {
        seat.cash += task.amount;
        addLog(state, { type: "received", playerId: seat.playerId, amount: task.amount });
      }
      return false;
    }
    case "pay":
      return pay(state, ctx, task.debt);
    case "leave_jail": {
      const seat = turnSeat(state);
      if (seat) {
        seat.jailed = false;
        seat.attempts = 0;
        addLog(state, { type: "freed", playerId: seat.playerId, how: task.how });
      }
      return false;
    }
    case "arrest":
      arrest(state, task.why);
      return false;
    case "after_roll":
      state.again = task.again;
      setWait(state, ctx, "free", state.turnId, FREE_MS);
      return true;
    case "auction":
      state.auction = { property: task.property, price: 0, leaderId: null, declinedBy: task.declinedBy };
      setWait(state, ctx, "auction", null, AUCTION_MS);
      return true;
    case "next_turn":
      return nextTurn(state, ctx);
    case "resume":
      return resume(state, ctx, task);
  }
}

const turnSeat = (state: State): Seat | undefined => playingSeat(state, state.turnId);

function resume(state: State, ctx: Ctx, task: Extract<Task, { type: "resume" }>): boolean {
  let actorId = task.actorId;
  if (task.phase === "debt") {
    if (!state.debt) return false;
    if (checkDebt(state)) {
      afterBankruptcy(state, ctx);
      return state.phase === "final";
    }
    actorId = state.debt.debtorId;
  } else if (task.phase === "trade") {
    if (!state.trade) return false;
    actorId = state.trade.responderId;
  } else if (actorId !== null && !playingSeat(state, actorId)) return false;
  setWait(state, ctx, task.phase, actorId, task.limitMs, task.leftMs ?? undefined);
  return true;
}

/* Turn */

export function startTurn(state: State, ctx: Ctx, playerId: string): void {
  state.turnId = playerId;
  state.doubles = 0;
  state.proposals = 0;
  state.card = null;
  state.again = false;
  if (seatOf(state, playerId)?.jailed) setWait(state, ctx, "jail", playerId, JAIL_MS);
  else setWait(state, ctx, "roll", playerId, ROLL_MS);
}

function nextTurn(state: State, ctx: Ctx): boolean {
  const at = state.seats.findIndex((s) => s.playerId === state.turnId);
  const later = state.seats.findIndex((s, i) => i > at && s.out === null);
  const next = state.seats[later >= 0 ? later : state.seats.findIndex((s) => s.out === null)];
  if (!next) {
    finish(state, ctx);
    return true;
  }
  const over = state.matchEndsAt !== null && ctx.now >= state.matchEndsAt;
  if (later < 0) {
    // Everybody had the same number of turns.
    if (over) {
      finish(state, ctx);
      return true;
    }
    state.round++;
  }
  if (over && !state.lastRound) {
    state.lastRound = true;
    addLog(state, { type: "last_round" });
  }
  startTurn(state, ctx, next.playerId);
  return true;
}

/* Dice, movement and spaces */

function rolled(state: State): void {
  const seat = turnSeat(state);
  if (!seat || !state.dice) return;
  const [a, b] = state.dice;
  addLog(state, { type: "rolled", playerId: seat.playerId, dice: [a, b] });
  // A failed attempt that isn't the last one goes straight to the free actions.
  if (seat.jailed && a !== b && state.tasks[0]?.type === "after_roll") {
    addLog(state, { type: "no_double", playerId: seat.playerId });
  }
}

function walk(state: State, steps: number): void {
  const seat = turnSeat(state);
  if (!seat) return;
  const from = seat.position;
  const path = pathFrom(from, steps);
  state.motion = { seq: ++state.seq, playerId: seat.playerId, from, path, jump: false };
  seat.position = path.at(-1) ?? from;
  const after: Task[] = [{ type: "show", ms: path.length * walkStepMs(path.length) + LAND_MS }];
  if (steps > 0 && path.includes(0)) after.push({ type: "salary" });
  state.tasks.unshift(...after);
}

const bankPayment = (debtorId: string, amount: number, reason: Debt["reason"]): Task => ({
  type: "pay",
  debt: { debtorId, creditorIds: [], each: amount, reason },
});

function land(state: State, ctx: Ctx, doubleRent: boolean): boolean {
  const seat = turnSeat(state);
  if (!seat) return false;
  const space = spaceOn(state.layout, seat.position);
  switch (space.kind) {
    case "lot":
    case "terminal":
    case "utility": {
      const holding = holdingAt(state, space.id);
      if (holding.ownerId === null) {
        setWait(state, ctx, "buy", seat.playerId, BUY_MS);
        return true;
      }
      if (holding.ownerId === seat.playerId || holding.mortgaged) return false;
      const rent =
        rentFor(state, space.id, state.dice) * (doubleRent && space.kind === "terminal" ? 2 : 1);
      state.tasks.unshift({
        type: "pay",
        debt: {
          debtorId: seat.playerId,
          creditorIds: [holding.ownerId],
          each: rent,
          reason: "rent",
        },
      });
      return false;
    }
    case "tax":
      state.tasks.unshift(bankPayment(seat.playerId, space.amount, "tax"));
      return false;
    case "card":
      draw(state, seat, space.deck);
      return false;
    case "arrest":
      state.tasks.unshift({ type: "arrest", why: "space" });
      return false;
    case "parking":
      if (state.options.pot && state.pot > 0) {
        seat.cash += state.pot;
        addLog(state, { type: "pot", playerId: seat.playerId, amount: state.pot });
        state.pot = 0;
      }
      return false;
    default:
      return false;
  }
}

function draw(state: State, seat: Seat, deck: Deck): void {
  const card = state.decks[deck].shift();
  if (card === undefined) return;
  if (card === jailCardIndex(deck)) seat.jailCards.push(deck);
  else state.decks[deck].push(card);
  state.card = { seq: ++state.seq, playerId: seat.playerId, deck, card };
  addLog(state, { type: "card", playerId: seat.playerId, deck, card });
  state.tasks.unshift({ type: "show", ms: CARD_MS }, { type: "card" });
}

function cardEffect(state: State): void {
  const seat = turnSeat(state);
  if (!seat || !state.card) return;
  const { effect } = cardAt(state.card.deck, state.card.card);
  const id = seat.playerId;
  const then = (...tasks: Task[]) => state.tasks.unshift(...tasks);
  const move = (steps: number, doubleRent = false) =>
    then({ type: "walk", steps }, { type: "land", doubleRent });
  switch (effect.type) {
    case "advance":
      move(stepsTo(seat.position, state.layout.indexOf(effect.to)));
      break;
    case "dearest":
      move(stepsTo(seat.position, dearestOf(state.layout, effect.group)));
      break;
    case "next_terminal":
      move(stepsTo(seat.position, nextTerminal(state.layout, seat.position)), true);
      break;
    case "back":
      move(-effect.steps);
      break;
    case "jail":
      then({ type: "arrest", why: "card" });
      break;
    case "jail_card":
      break;
    case "repairs": {
      const total = ownedBy(state, id).reduce((sum, p) => {
        const { level } = holdingAt(state, p.id);
        return sum + (level === HOTEL ? effect.hotel : level * effect.house);
      }, 0);
      if (total > 0) then(bankPayment(id, total, "card"));
      break;
    }
    case "receive":
      then({ type: "receive", amount: effect.amount });
      break;
    case "pay":
      then(bankPayment(id, effect.amount, "card"));
      break;
    case "pay_each": {
      const creditorIds = othersAfter(state, id);
      if (creditorIds.length > 0) {
        then({
          type: "pay",
          debt: { debtorId: id, creditorIds, each: effect.amount, reason: "card" },
        });
      }
      break;
    }
    case "receive_each":
      then(
        ...othersAfter(state, id).map((debtorId): Task => ({
          type: "pay",
          debt: { debtorId, creditorIds: [id], each: effect.amount, reason: "card" },
        })),
      );
      break;
  }
}

function arrest(state: State, why: Extract<Task, { type: "arrest" }>["why"]): void {
  const seat = turnSeat(state);
  if (!seat) return;
  state.motion = {
    seq: ++state.seq,
    playerId: seat.playerId,
    from: seat.position,
    path: [JAIL],
    jump: true,
  };
  seat.position = JAIL;
  seat.jailed = true;
  seat.attempts = 0;
  state.again = false;
  addLog(state, { type: "arrested", playerId: seat.playerId, why });
  // The turn ends here; auctions already owed to the table still happen.
  state.tasks = [
    { type: "show", ms: ARREST_MS },
    ...state.tasks.filter((t) => t.type === "auction"),
    { type: "next_turn" },
  ];
}

/* Money owed */

function transfer(state: State, debt: Debt): void {
  const seat = seatOf(state, debt.debtorId);
  if (!seat) return;
  seat.cash -= debtTotal(debt);
  for (const id of debt.creditorIds) {
    const creditor = seatOf(state, id);
    if (creditor) creditor.cash += debt.each;
  }
  if (state.options.pot && debt.creditorIds.length === 0 && debt.reason !== "jail")
    state.pot += debt.each;
  addLog(state, {
    type: "paid",
    playerId: debt.debtorId,
    toIds: [...debt.creditorIds],
    each: debt.each,
    reason: debt.reason,
    space: spaceOn(state.layout, seat.position).id,
  });
}

function pay(state: State, ctx: Ctx, owed: Debt): boolean {
  const seat = playingSeat(state, owed.debtorId);
  if (!seat) return false;
  const creditorIds = owed.creditorIds.filter((id) => playingSeat(state, id));
  if (owed.creditorIds.length > 0 && creditorIds.length === 0) return false;
  state.debt = { ...owed, creditorIds };
  if (checkDebt(state)) {
    afterBankruptcy(state, ctx);
    return state.phase === "final";
  }
  setWait(state, ctx, "debt", owed.debtorId, DEBT_MS);
  return true;
}

/** Whether the debtor could still get money from a trade. */
function canStillTrade(state: State, seat: Seat): boolean {
  return (
    !seat.bot &&
    state.turnId === seat.playerId &&
    state.proposals < MAX_PROPOSALS &&
    (seat.jailCards.length > 0 || ownedBy(state, seat.playerId).length > 0)
  );
}

/** Auctions of who just went bankrupt, waiting to be put in the queue. */
const pending = new WeakMap<State, Task[]>();

/**
 * Settles the debt if it can be decided now: pays it when there is enough, or declares the
 * bankruptcy when nothing else could raise the money. True when the debt is over; the caller
 * then calls `afterBankruptcy` (or pumps, which does it) and goes on with the queue.
 */
export function checkDebt(state: State): boolean {
  const debt = state.debt;
  if (!debt) return true;
  const seat = playingSeat(state, debt.debtorId);
  const total = debtTotal(debt);
  if (seat && seat.cash >= total) {
    transfer(state, debt);
  } else if (seat) {
    if (seat.cash + maxRaise(state, seat.playerId) >= total || canStillTrade(state, seat))
      return false;
    pending.set(state, goBankrupt(state, debt));
  }
  state.debt = null;
  return true;
}

/** Puts the consequences of a bankruptcy (if there was one) in the queue, or ends the match. */
export function afterBankruptcy(state: State, ctx: Ctx): void {
  const auctions = pending.get(state);
  if (!auctions) return;
  pending.delete(state);
  if (isOver(state)) return finish(state, ctx);
  if (playingSeat(state, state.turnId)) state.tasks.unshift(...auctions);
  else endTurnWith(state, auctions);
}

/** The turn player is out: only the auctions are left of their turn. */
export function endTurnWith(state: State, auctions: Task[]): void {
  state.tasks = [
    ...state.tasks.filter((t) => t.type === "auction"),
    ...auctions,
    { type: "next_turn" },
  ];
}

/* Selling to the bank */

export function sellLevel(state: State, seat: Seat, id: number): void {
  const holding = holdingAt(state, id);
  holding.level--;
  seat.cash += levelCost(id) / 2;
  addLog(state, { type: "sold", playerId: seat.playerId, property: id, level: holding.level });
}

export function mortgage(state: State, seat: Seat, id: number): void {
  holdingAt(state, id).mortgaged = true;
  seat.cash += mortgageValue(id);
  addLog(state, { type: "mortgaged", playerId: seat.playerId, property: id });
}

/** Sells and mortgages only what is needed (rules, section 10); still short, goes bankrupt. */
export function liquidate(state: State, ctx: Ctx): void {
  const debt = state.debt;
  const seat = debt && playingSeat(state, debt.debtorId);
  if (!debt || !seat) return;
  const short = () => seat.cash < debtTotal(debt);
  const mortgageFree = () => {
    const free = ownedBy(state, seat.playerId)
      .filter((p) => !holdingAt(state, p.id).mortgaged && !groupHasBuildings(state, p.id))
      .sort((a, b) => a.price - b.price || a.id - b.id);
    for (const p of free) if (short()) mortgage(state, seat, p.id);
  };
  mortgageFree();
  while (short()) {
    // Only the highest level of a group can be sold.
    const level = (id: number) => holdingAt(state, id).level;
    const next = ownedBy(state, seat.playerId)
      .filter((p) => level(p.id) > 0 && siblings(p.id).every((q) => level(q.id) <= level(p.id)))
      .sort((a, b) => levelCost(a.id) - levelCost(b.id) || a.price - b.price || a.id - b.id)[0];
    if (!next) break;
    sellLevel(state, seat, next.id);
  }
  mortgageFree();
  if (short()) pending.set(state, goBankrupt(state, debt));
  else transfer(state, debt);
  state.debt = null;
  afterBankruptcy(state, ctx);
  pump(state, ctx);
}

/* Leaving the match */

function returnCards(state: State, seat: Seat): void {
  for (const deck of seat.jailCards) state.decks[deck].push(jailCardIndex(deck));
  seat.jailCards = [];
}

/** Gives everything back to the bank; returns the auctions of the properties. */
export function surrender(state: State, seat: Seat, out: "bankrupt" | "quit"): Task[] {
  const auctions = ownedBy(state, seat.playerId).map((p): Task => {
    state.holdings[p.id] = { ownerId: null, level: 0, mortgaged: false };
    return { type: "auction", property: p.id, declinedBy: null };
  });
  returnCards(state, seat);
  seat.cash = 0;
  seat.jailed = false;
  seat.out = out;
  seat.outOrder = state.seats.filter((s) => s.out !== null).length;
  return auctions;
}

function goBankrupt(state: State, debt: Debt): Task[] {
  const seat = playingSeat(state, debt.debtorId);
  if (!seat) return [];
  // Buildings go back to the bank for half the cost.
  for (const p of ownedBy(state, seat.playerId)) {
    const holding = holdingAt(state, p.id);
    seat.cash += (holding.level * levelCost(p.id)) / 2;
    holding.level = 0;
  }
  addLog(state, { type: "bankrupt", playerId: seat.playerId, toIds: [...debt.creditorIds] });
  const [only] = debt.creditorIds;
  const creditor =
    debt.creditorIds.length === 1 && only !== undefined ? playingSeat(state, only) : undefined;
  if (creditor) {
    creditor.cash += seat.cash;
    creditor.jailCards.push(...seat.jailCards);
    seat.jailCards = [];
    for (const p of ownedBy(state, seat.playerId))
      holdingAt(state, p.id).ownerId = creditor.playerId;
  } else {
    const share = debt.creditorIds.length > 0 ? Math.floor(seat.cash / debt.creditorIds.length) : 0;
    for (const id of debt.creditorIds) {
      const other = playingSeat(state, id);
      if (other) other.cash += share;
    }
  }
  return surrender(state, seat, "bankrupt");
}

/* End */

/** One player left, or nobody but bots where there were people. */
export function isOver(state: State): boolean {
  const alive = playingSeats(state);
  return alive.length <= 1 || (state.seats.some((s) => !s.bot) && alive.every((s) => s.bot));
}

export function finish(state: State, ctx: Ctx): void {
  state.tasks = [];
  state.auction = null;
  state.trade = null;
  state.debt = null;
  state.again = false;
  pending.delete(state);
  setWait(state, ctx, "final", null, FINAL_MS);
}

export function closeAuction(state: State, ctx: Ctx): void {
  const auction = state.auction;
  if (!auction) return;
  const winner = auction.leaderId === null ? undefined : playingSeat(state, auction.leaderId);
  if (winner) {
    winner.cash -= auction.price;
    const decliner =
      auction.declinedBy === null || auction.declinedBy === winner.playerId ? undefined : playingSeat(state, auction.declinedBy);
    const amount = decliner ? auctionCommission(auction.price) : 0;
    if (decliner) decliner.cash += amount;
    state.holdings[auction.property] = { ownerId: winner.playerId, level: 0, mortgaged: false };
    addLog(state, {
      type: "bought",
      playerId: winner.playerId,
      property: auction.property,
      price: auction.price,
      auction: true,
      commission: decliner ? { toId: decliner.playerId, amount } : null,
    });
  } else addLog(state, { type: "unsold", property: auction.property });
  state.auction = null;
  state.tasks.unshift({ type: "show", ms: AUCTION_RESULT_MS });
  pump(state, ctx);
}
