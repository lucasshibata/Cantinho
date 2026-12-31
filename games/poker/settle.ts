import { collectBets } from "./betting";
import { RESULT_FOLD_MS, RESULT_SHOWDOWN_MS } from "./constants";
import { evaluate, type HandValue } from "./evaluator";
import { potLayers, splitPot } from "./pots";
import { alivePlayers } from "./scoring";
import {
  chipsInHand,
  isDealt,
  isLive,
  liveSeats,
  setClock,
  type Ctx,
  type Seat,
  type State,
} from "./state";
import { clockwise } from "./table";
import type { HandResult, HandReveal, PotAward, PotView } from "./types";

/** Every contribution of the hand, for the pot layers. `collected` leaves out the open bets. */
export function potsOf(state: State, collected: boolean): PotView[] {
  const amount = (c: { total: number; bet: number }) => c.total - (collected ? c.bet : 0);
  return potLayers(
    [
      ...state.seats.map((s) => ({ id: s.playerId, amount: amount(s), live: isLive(s) })),
      ...state.ghosts.map((g) => ({ id: null, amount: amount(g), live: false })),
    ],
    state.dead,
  );
}

/** Tournament: who lost everything goes out; who began the hand with more places better. */
function eliminate(state: State, ctx: Ctx): HandResult["eliminated"] {
  if (state.config.mode !== "tournament") return [];
  const busted = state.seats.filter(
    (s) => isDealt(s) && s.stack === 0 && state.records[s.playerId]?.place === null,
  );
  const remaining = alivePlayers(state).length - busted.length;
  return busted.map((seat) => {
    const place =
      remaining + 1 + busted.filter((other) => other.startStack > seat.startStack).length;
    const record = state.records[seat.playerId];
    if (record) record.place = place;
    ctx.events.push({ type: "eliminated", playerId: seat.playerId, place });
    return { playerId: seat.playerId, place };
  });
}

function endHand(state: State, ctx: Ctx, result: HandResult, ms: number): void {
  for (const seat of state.seats) {
    seat.bet = 0;
    seat.total = 0;
    seat.pre = null;
  }
  state.dead = 0;
  state.ghosts = [];
  state.turnId = null;
  state.phase = "result";
  result.eliminated = eliminate(state, ctx);
  state.result = result;
  setClock(state, ctx, "result", ms);
}

/** Everybody else folded: the last one takes it all without showing. */
export function finishUncontested(state: State, ctx: Ctx): void {
  collectBets(state, ctx);
  const [winner] = liveSeats(state);
  const amount = chipsInHand(state);
  if (winner) winner.stack += amount;
  else state.chipsOut += amount;
  const winners = winner ? [{ playerId: winner.playerId, amount }] : [];
  ctx.events.push({
    type: "won",
    playerIds: winners.map((w) => w.playerId),
    amount,
    handName: null,
  });
  const awards = [{ pot: 0, amount, winners }];
  endHand(
    state,
    ctx,
    { uncontested: true, awards, reveals: [], muckedIds: [], eliminated: [] },
    RESULT_FOLD_MS,
  );
}

/** Last aggressor of the river first, else first live player left of the button; then clockwise. */
function showdownOrder(state: State): Seat[] {
  const order = clockwise(liveSeats(state), state.buttonSeat ?? 0);
  const first = order.findIndex((s) => s.playerId === state.aggressorId);
  return first <= 0 ? order : [...order.slice(first), ...order.slice(0, first)];
}

/** Who must show: everybody in an all-in runout, else only who wins or ties some pot so far. */
function revealOrder(state: State, pots: PotView[], values: Map<string, HandValue>): Seat[] {
  const shown: Seat[] = [];
  const score = (id: string) => values.get(id)?.score ?? 0;
  for (const seat of showdownOrder(state)) {
    const contends = pots.some(
      (pot) =>
        pot.playerIds.includes(seat.playerId) &&
        shown.every(
          (s) => !pot.playerIds.includes(s.playerId) || score(seat.playerId) >= score(s.playerId),
        ),
    );
    if (state.runout || contends) shown.push(seat);
  }
  return shown;
}

function awardPot(
  state: State,
  pot: PotView,
  index: number,
  values: Map<string, HandValue>,
): PotAward {
  const contenders = clockwise(liveSeats(state), state.buttonSeat ?? 0).filter((s) =>
    pot.playerIds.includes(s.playerId),
  );
  const score = (seat: Seat) => values.get(seat.playerId)?.score ?? 0;
  const top = Math.max(...contenders.map(score));
  const winners = splitPot(
    pot.amount,
    contenders.filter((s) => score(s) === top).map((s) => s.playerId),
  );
  for (const winner of winners) {
    const seat = contenders.find((s) => s.playerId === winner.playerId);
    if (seat) seat.stack += winner.amount;
  }
  return { pot: index, amount: pot.amount, winners };
}

/** The public entry of a shown hand; the name only once the whole board is out. */
export function revealOf(state: State, seat: Seat): HandReveal {
  const value = state.board.length === 5 ? evaluate([...seat.cards, ...state.board]) : null;
  return {
    playerId: seat.playerId,
    cards: [...seat.cards],
    handName: value?.name ?? null,
    best: [...(value?.best ?? [])],
  };
}

export function showdown(state: State, ctx: Ctx): void {
  const pots = potsOf(state, false);
  const values = new Map(
    liveSeats(state).map((s) => [s.playerId, evaluate([...s.cards, ...state.board])]),
  );
  const shown = revealOrder(state, pots, values);
  ctx.events.push({ type: "showdown" });
  for (const seat of shown) seat.shown = true;
  const reveals = shown.map((seat) => revealOf(state, seat));
  const muckedIds = liveSeats(state)
    .filter((s) => !shown.includes(s))
    .map((s) => s.playerId);
  const awards = pots.map((pot, i) => awardPot(state, pot, i, values));
  for (const award of awards) {
    const [first] = award.winners;
    ctx.events.push({
      type: "won",
      playerIds: award.winners.map((w) => w.playerId),
      amount: award.amount,
      handName: values.get(first?.playerId ?? "")?.name ?? null,
    });
  }
  endHand(
    state,
    ctx,
    { uncontested: false, awards, reveals, muckedIds, eliminated: [] },
    RESULT_SHOWDOWN_MS,
  );
}
