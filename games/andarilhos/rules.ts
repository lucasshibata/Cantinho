import {
  AWARDS,
  AWARD_REVEAL_MS,
  AWARD_SUSPENSE_MS,
  FINAL_MS,
  WALK_MAX_MS,
  WALK_STEP_MS,
  travelerInfo,
} from "./config";
import { enter, OK, refuse, type Ctx, type Result } from "./flow";
import { activeSeats, moveOptions, nextPlayer, seatOf } from "./queries";
import { awardResult } from "./scoring";
import { shuffle, type Seat, type State } from "./state";
import { arrive, buy, eat, offer } from "./stops";
import type { Input } from "./types";

/*
 * Pure engine of Andarilhos: the traveler pick, the turns, the awards and who leaves.
 * `auto_play` is not here: it needs to know who is connected (see `auto-play.ts`).
 */

export type { Ctx, Result } from "./flow";

function clearStop(state: State): void {
  if (state.phase === "decide" && state.decision?.kind === "market") {
    state.souvenirDiscard.push(...state.decision.itemIds);
  }
  state.walk = null;
  state.decision = null;
  state.outcome = null;
}

function startSuspense(state: State, ctx: Ctx): void {
  const id = AWARDS[state.awardIndex];
  if (!id) return;
  state.awardResult = null;
  enter(state, "awards", AWARD_SUSPENSE_MS, ctx);
  state.events.push({ type: "award", id, stage: "suspense", someone: false });
}

function startAwards(state: State, ctx: Ctx): void {
  clearStop(state);
  state.turnId = null;
  state.awardIndex = 0;
  startSuspense(state, ctx);
}

/** Points are credited exactly at the reveal. */
function revealAward(state: State, ctx: Ctx): void {
  const id = AWARDS[state.awardIndex];
  if (!id) return;
  const result = awardResult(state, id);
  for (const winner of result.winners) {
    const seat = seatOf(state, winner.playerId);
    if (!seat) continue;
    seat.points += winner.points;
    if (id !== "temple") seat.awards++;
  }
  state.awardResult = { id, ...result };
  enter(state, "awards", AWARD_REVEAL_MS, ctx);
  state.events.push({ type: "award", id, stage: "reveal", someone: result.winners.length > 0 });
}

function advanceAwards(state: State, ctx: Ctx): void {
  if (!state.awardResult) return revealAward(state, ctx);
  if (state.awardIndex + 1 < AWARDS.length) {
    state.awardIndex++;
    return startSuspense(state, ctx);
  }
  state.awardResult = null;
  enter(state, "final", FINAL_MS, ctx);
  state.events.push({ type: "final" });
}

function startTurn(state: State, ctx: Ctx): void {
  clearStop(state);
  const id = nextPlayer(state);
  if (id === null || activeSeats(state).length <= 1) return startAwards(state, ctx);
  state.turnId = id;
  enter(state, "move", null, ctx);
}

/** Everybody chose: random order in the village, then the first turn. */
function startJourney(state: State, ctx: Ctx): void {
  shuffle(activeSeats(state), ctx.random).forEach((seat, i) => (seat.slot = i));
  state.events.push({ type: "journey_start" });
  startTurn(state, ctx);
}

const allPicked = (state: State) => activeSeats(state).every((s) => s.travelerId !== null);

function pick(state: State, seat: Seat, travelerId: string, ctx: Ctx): Result {
  if (state.phase !== "pick") return refuse("A viagem já começou.");
  if (seat.travelerId !== null) return refuse("Você já escolheu.");
  const traveler = travelerInfo(travelerId);
  if (!traveler || !seat.offers.includes(travelerId)) return refuse("Esse viajante não foi oferecido a você.");
  seat.travelerId = travelerId;
  seat.coins = traveler.coins;
  if (allPicked(state)) startJourney(state, ctx);
  return OK;
}

function move(state: State, seat: Seat, position: number, ctx: Ctx): Result {
  const option = moveOptions(state, seat.playerId).find((o) => o.position === position);
  if (!option) return refuse("Você não pode ir até aí.");
  if (option.blocked === "full") return refuse("Essa parada está ocupada.");
  if (option.blocked) return refuse("Você não tem moedas para essa parada.");
  const from = seat.position;
  seat.position = position;
  seat.slot = option.slot;
  const ms = Math.min((position - from) * WALK_STEP_MS, WALK_MAX_MS);
  state.walk = { playerId: seat.playerId, from, to: position, ms };
  enter(state, "walk", ms, ctx);
  state.events.push({ type: "walk", playerId: seat.playerId, steps: position - from });
  return OK;
}

export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  const seat = seatOf(state, playerId);
  if (!seat || seat.removed) return refuse("Você não está nesta viagem.");
  if (input.type === "pick") return pick(state, seat, input.travelerId, ctx);
  if (input.type === "auto_play") return refuse("Só o líder pode fazer isso.");
  if (state.turnId !== playerId) return refuse("Não é a sua vez.");
  if (input.type === "move") {
    return state.phase === "move" ? move(state, seat, input.position, ctx) : refuse("Agora não dá para andar.");
  }
  if (state.phase !== "decide") return refuse("Agora não há nada para escolher.");
  if (input.type === "buy") return buy(state, seat, input.itemIds, ctx);
  if (input.type === "offer") return offer(state, seat, input.coins, ctx);
  return eat(state, seat, input.dishId, ctx);
}

/** The timer of the current step ran out (`final` is closed by the server). */
export function advance(state: State, ctx: Ctx): void {
  if (state.phase === "walk") arrive(state, ctx);
  else if (state.phase === "show") startTurn(state, ctx);
  else if (state.phase === "awards") advanceAwards(state, ctx);
}

/** Left the room for good: their places are free and the journey goes on. */
export function removePlayer(state: State, playerId: string, ctx: Ctx): void {
  const seat = seatOf(state, playerId);
  if (!seat || seat.removed) return;
  seat.removed = true;
  if (state.phase === "awards" || state.phase === "final") return;
  if (activeSeats(state).length <= 1) return startAwards(state, ctx);
  if (state.phase === "pick") {
    if (allPicked(state)) startJourney(state, ctx);
  } else if (state.turnId === playerId) {
    startTurn(state, ctx);
  }
}
