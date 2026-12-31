import { FINAL_MS } from "./constants";
import { startHand } from "./hand";
import { alivePlayers, buildStandings } from "./scoring";
import { isPaused, playedTime, setClock, type Ctx, type Seat, type State } from "./state";
import { isEligible } from "./table";

/** Brings the stack back to the starting one (cash). */
export function applyRebuy(state: State, ctx: Ctx, seat: Seat): void {
  seat.rebuyPending = false;
  const amount = state.config.startingStack - seat.stack;
  const record = state.records[seat.playerId];
  if (amount <= 0 || !record) return;
  seat.stack += amount;
  record.bought += amount;
  state.totalBought += amount;
  ctx.events.push({ type: "rebuy", playerId: seat.playerId, amount });
}

export function finalize(state: State, ctx: Ctx): void {
  state.playedMs = playedTime(state, ctx.now);
  state.playedSince = null;
  state.phase = "final";
  state.turnId = null;
  state.result = null;
  state.leaderPaused = false;
  state.standings = buildStandings(state);
  setClock(state, ctx, "final", FINAL_MS);
  const winnerIds = state.standings.filter((l) => l.place === 1).map((l) => l.playerId);
  ctx.events.push({ type: "game_over", winnerIds });
}

function toWaiting(state: State): void {
  state.phase = "waiting";
  state.turnId = null;
  state.clock = null;
  state.result = null;
  state.board = [];
  state.street = "preflop";
  state.runout = false;
  for (const seat of state.seats) {
    Object.assign(seat, { cards: [], folded: false, lastAction: null, pre: null, shown: false });
  }
}

/** Between hands: requested rebuys and breaks take effect, the eliminated leave the table. */
function prepareSeats(state: State, ctx: Ctx): void {
  if (state.config.mode === "tournament") {
    state.seats = state.seats.filter((s) => state.records[s.playerId]?.place === null);
    return;
  }
  for (const seat of state.seats) {
    if (seat.rebuyPending) applyRebuy(state, ctx, seat);
    if (seat.sitOutNext) seat.sittingOut = true;
    seat.sitOutNext = false;
  }
}

/** The result is over (or `waiting` may be): next hand, waiting or the end. */
export function nextHand(state: State, ctx: Ctx): void {
  if (state.ending) return finalize(state, ctx);
  prepareSeats(state, ctx);
  if (state.config.mode === "tournament" && alivePlayers(state).length <= 1)
    return finalize(state, ctx);
  if (state.seats.filter((s) => isEligible(state, s)).length >= 2) startHand(state, ctx);
  else toWaiting(state);
}

/** `waiting` starts by itself as soon as two players can be dealt in. */
export function tryStart(state: State, ctx: Ctx): void {
  if (state.phase !== "waiting" || isPaused(state)) return;
  if (state.ending || state.seats.filter((s) => isEligible(state, s)).length >= 2)
    nextHand(state, ctx);
}
