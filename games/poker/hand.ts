import { collectBets, nextToAct, putIn } from "./betting";
import { AWAY_TURN_MS, DEAL_MS, PRE_ACTION_MS, RUNOUT_MS, STREET_MS, blindsAt } from "./constants";
import { buildDeck, shuffle } from "./deck";
import { finishUncontested, showdown } from "./settle";
import { canAct, liveSeats, playedTime, setClock, type Ctx, type Seat, type State } from "./state";
import { clockwise, isEligible, markMissedBlinds, nextPositions, type Positions } from "./table";
import type { Blinds, Card, LastAction, Street } from "./types";

export function openTurn(state: State, ctx: Ctx, seat: Seat): void {
  state.turnId = seat.playerId;
  state.turnSeq++;
  const full = state.config.turnSeconds * 1000;
  const ms = seat.pre ? PRE_ACTION_MS : seat.away ? AWAY_TURN_MS : full;
  setClock(state, ctx, "turn", ms);
}

/** Hands the turn to the next player who has to act after `from`, or closes the street. */
export function progress(state: State, ctx: Ctx, from: number): void {
  if (liveSeats(state).length <= 1) return finishUncontested(state, ctx);
  const next = nextToAct(state, from);
  if (next) openTurn(state, ctx, next);
  else closeStreet(state, ctx);
}

function closeStreet(state: State, ctx: Ctx): void {
  collectBets(state, ctx);
  state.turnId = null;
  if (!state.runout && state.seats.filter(canAct).length <= 1) {
    state.runout = true;
    for (const seat of liveSeats(state)) seat.shown = true;
    ctx.events.push({ type: "runout" });
  }
  setClock(state, ctx, "street", state.runout ? RUNOUT_MS : STREET_MS);
}

const NEXT_STREET: Record<number, Street> = { 0: "flop", 3: "turn", 4: "river" };

/** The pause between streets is over: deals the next one, or goes to the showdown. */
export function streetDue(state: State, ctx: Ctx): void {
  const street = NEXT_STREET[state.board.length];
  if (!street) return showdown(state, ctx);
  const cards = state.deck.splice(0, street === "flop" ? 3 : 1);
  state.board.push(...cards);
  state.street = street;
  state.currentBet = 0;
  state.lastFullRaise = blindsAt(state.config, state.level).big;
  state.aggressorId = null;
  for (const seat of state.seats) {
    seat.acted = false;
    seat.actedBet = 0;
    seat.lastAction = null;
  }
  ctx.events.push({ type: "street", street, cards });
  if (state.runout) setClock(state, ctx, "street", RUNOUT_MS);
  else progress(state, ctx, state.buttonSeat ?? 0);
}

function updateLevel(state: State, ctx: Ctx): void {
  if (state.config.mode !== "tournament") return;
  const level = 1 + Math.floor(playedTime(state, ctx.now) / (state.config.levelMinutes * 60_000));
  if (level <= state.level) return;
  state.level = level;
  ctx.events.push({ type: "level_up", level, blinds: blindsAt(state.config, level) });
}

function resetForHand(state: State): void {
  state.phase = "hand";
  state.street = "preflop";
  state.board = [];
  state.dead = 0;
  state.ghosts = [];
  state.result = null;
  state.runout = false;
  state.aggressorId = null;
  state.turnId = null;
  for (const seat of state.seats) {
    Object.assign(seat, { cards: [], folded: false, bet: 0, total: 0, acted: false, actedBet: 0 });
    Object.assign(seat, { lastAction: null, pre: null, shown: false, startStack: seat.stack });
  }
}

/** Two cards each, one at a time, starting left of the button. */
function deal(state: State, ctx: Ctx, players: readonly Seat[]): void {
  state.deck = shuffle(buildDeck(), ctx.random);
  const order = clockwise(players, state.buttonSeat ?? 0);
  for (let round = 0; round < 2; round++) {
    for (const seat of order) seat.cards.push(state.deck.shift() as Card);
  }
  for (const seat of order) {
    const record = state.records[seat.playerId];
    if (record) record.handsDealt++;
  }
}

function post(seat: Seat, amount: number, type: LastAction["type"]): number {
  const chips = putIn(seat, amount);
  seat.lastAction = { type, amount: chips };
  return chips;
}

function postAntes(state: State, players: readonly Seat[], ante: number): void {
  if (ante <= 0) return;
  for (const seat of players) {
    const chips = Math.min(seat.stack, ante);
    seat.stack -= chips;
    seat.total += chips;
  }
}

/** Blinds missed while out: a live big blind, plus the small one as dead money. */
function postDebts(state: State, ctx: Ctx, players: readonly Seat[], blinds: Blinds): void {
  for (const seat of players) {
    if (seat.seat !== state.bigBlindSeat && (seat.owesBig || seat.owesSmall)) {
      let paid = 0;
      if (seat.owesBig) paid += putIn(seat, Math.max(0, blinds.big - seat.bet));
      if (seat.owesSmall) {
        const dead = Math.min(seat.stack, blinds.small);
        seat.stack -= dead;
        state.dead += dead;
        paid += dead;
      }
      seat.lastAction = { type: "post", amount: paid };
      ctx.events.push({
        type: "action",
        playerId: seat.playerId,
        action: "post",
        amount: paid,
        to: seat.bet,
        timeout: false,
      });
    }
    seat.owesBig = false;
    seat.owesSmall = false;
  }
}

function postBlinds(state: State, ctx: Ctx, players: readonly Seat[], positions: Positions): void {
  const blinds = blindsAt(state.config, state.level);
  postAntes(state, players, blinds.ante);
  const small = positions.smallDead ? undefined : players.find((s) => s.seat === positions.small);
  const big = players.find((s) => s.seat === positions.big) as Seat;
  if (small) post(small, blinds.small, "small_blind");
  post(big, blinds.big, "big_blind");
  ctx.events.push({ type: "blinds", smallId: small?.playerId ?? null, bigId: big.playerId });
  postDebts(state, ctx, players, blinds);
  state.currentBet = blinds.big;
  state.lastFullRaise = blinds.big;
}

/** Deals a new hand. The caller guarantees at least two players can be dealt in. */
export function startHand(state: State, ctx: Ctx): void {
  const players = state.seats.filter((s) => isEligible(state, s));
  const positions = nextPositions(state, players, ctx.random);
  markMissedBlinds(state, players, positions);
  state.buttonSeat = positions.button;
  state.smallBlindSeat = positions.small;
  state.smallDead = positions.smallDead;
  state.bigBlindSeat = positions.big;
  state.handNo++;
  resetForHand(state);
  updateLevel(state, ctx);
  ctx.events.push({ type: "hand_start", handNo: state.handNo });
  deal(state, ctx, players);
  postBlinds(state, ctx, players, positions);
  setClock(state, ctx, "deal", DEAL_MS);
}
