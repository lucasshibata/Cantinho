import { collectBets, needsToAct } from "./betting";
import { MAX_SEATS } from "./constants";
import { progress } from "./hand";
import { applyRebuy, tryStart } from "./match";
import { alivePlayers } from "./scoring";
import { finishUncontested } from "./settle";
import {
  createRecord,
  createSeat,
  isDealt,
  liveSeats,
  lowestFreeSeat,
  seatOf,
  setClock,
  type Ctx,
  type Seat,
  type State,
} from "./state";

/** The player is clearly there: no longer away, and their turn gets the full time again. */
export function markPresent(state: State, ctx: Ctx, seat: Seat): void {
  seat.misses = 0;
  if (!seat.away) return;
  seat.away = false;
  if (state.turnId === seat.playerId) setClock(state, ctx, "turn", state.config.turnSeconds * 1000);
}

export function sit(state: State, playerId: string): Seat | null {
  const free = lowestFreeSeat(state);
  if (free === null) return null;
  const stack = state.config.startingStack;
  const seat = createSeat(free, playerId, stack);
  state.seats = [...state.seats, seat].sort((a, b) => a.seat - b.seat);
  state.records[playerId] = createRecord(playerId, stack);
  state.totalBought += stack;
  return seat;
}

/** A player arrives (late or back). Unknown players of a running tournament only watch. */
export function join(state: State, ctx: Ctx, playerId: string): void {
  if (state.removedIds.includes(playerId) || state.phase === "final") return;
  const existing = seatOf(state, playerId);
  if (existing) {
    markPresent(state, ctx, existing);
    return tryStart(state, ctx);
  }
  const lateInTournament = state.config.mode === "tournament" && state.phase !== "setup";
  if (lateInTournament) return;
  const seat = sit(state, playerId);
  if (!seat) return;
  // Only with hands going on: a table that is waiting starts fresh.
  seat.owesBig = state.phase === "hand" || state.phase === "result";
  ctx.events.push({ type: "joined", playerId });
  tryStart(state, ctx);
}

/** After somebody left in the middle of a hand: the game must not wait for them. */
function continueHand(state: State, ctx: Ctx, gone: Seat): void {
  if (liveSeats(state).length <= 1) {
    collectBets(state, ctx);
    return finishUncontested(state, ctx);
  }
  if (state.clock?.kind !== "turn") return;
  if (state.turnId === gone.playerId) return progress(state, ctx, gone.seat);
  const current = state.turnId ? seatOf(state, state.turnId) : undefined;
  // With one opponent less, the player on turn may have nothing left to decide.
  if (current && !needsToAct(state, current))
    progress(state, ctx, (current.seat + MAX_SEATS - 1) % MAX_SEATS);
}

function dropRecord(state: State, playerId: string): void {
  state.records = Object.fromEntries(
    Object.entries(state.records).filter(([id]) => id !== playerId),
  );
}

/** Takes the seat away: folds the hand (the bet stays) and the rest leaves the table. */
export function departSeat(state: State, ctx: Ctx, seat: Seat): void {
  const record = state.records[seat.playerId];
  if (state.phase === "setup") {
    state.totalBought -= seat.stack;
    dropRecord(state, seat.playerId);
  } else {
    if (record && state.config.mode === "tournament" && record.place === null) {
      record.place = alivePlayers(state).length;
    }
    if (record) record.left = true;
    // Cash: who is gone is out of the standings.
    if (state.config.mode === "cash") dropRecord(state, seat.playerId);
    state.chipsOut += seat.stack;
  }
  const inHand = state.phase === "hand" && isDealt(seat);
  if (inHand) state.ghosts.push({ total: seat.total, bet: seat.bet });
  state.seats = state.seats.filter((s) => s !== seat);
  ctx.events.push({ type: "left", playerId: seat.playerId });
  if (inHand) continueHand(state, ctx, seat);
}

export function leave(state: State, ctx: Ctx, playerId: string): void {
  const seat = seatOf(state, playerId);
  if (seat && state.phase !== "final") departSeat(state, ctx, seat);
}

/** Cash: asked between hands, granted right away when the table is waiting. */
export function requestRebuy(state: State, ctx: Ctx, seat: Seat): void {
  seat.rebuyPending = true;
  if (state.phase !== "waiting") return;
  applyRebuy(state, ctx, seat);
  tryStart(state, ctx);
}
