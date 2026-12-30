/** Playing for who is disconnected for too long. Turns come one at a time, so a phone never plays two at once. */
import { TAKEOVER_ROUNDS } from "./constants";
import type { Input, State } from "./types";
import { log, survivorOf, type Ctx } from "./world";

export const controls = (state: State, byId: string, playerId: string): boolean =>
  byId === playerId || state.controls[playerId] === byId;

/** Away for whole rounds (the one in which they dropped doesn't count), and nobody plays for them yet. */
const isUp = (state: State, playerId: string): boolean => {
  const since = state.absentRound[playerId];
  const status = survivorOf(state, playerId)?.status;
  return (
    since !== undefined &&
    state.round > since + TAKEOVER_ROUNDS &&
    state.controls[playerId] === undefined &&
    status !== undefined &&
    status !== "dead"
  );
};

/** Who is asked: the one connected for the longest time, among who didn't say no. */
function candidate(state: State, ctx: Ctx, playerId: string): string | undefined {
  return state.survivors
    .map((s) => s.playerId)
    .filter((id) => ctx.isConnected(id) && !ctx.isBot(id) && !(state.declined[playerId] ?? []).includes(id))
    .sort((a, b) => (state.backAt[a] ?? 0) - (state.backAt[b] ?? 0))[0];
}

/** The disconnected players this one is asked to play for. */
export const takeoversFor = (state: State, ctx: Ctx, byId: string): string[] =>
  state.phase !== "survivors" && state.phase !== "horde"
    ? []
    : state.survivors
        .map((s) => s.playerId)
        .filter((id) => isUp(state, id) && candidate(state, ctx, id) === byId);

export function answerTakeover(state: State, ctx: Ctx, byId: string, targetId: string, accept: boolean): string | null {
  if (!takeoversFor(state, ctx, byId).includes(targetId)) return "Esse pedido não vale mais";
  if (!accept) {
    (state.declined[targetId] ??= []).push(byId);
    return null;
  }
  state.controls[targetId] = byId;
  log(state, { type: "takeover", playerId: targetId, byId });
  return null;
}

/** Whose survivor this phone is playing with. */
export const actingAs = (state: State, playerId: string): string =>
  state.turn !== null && state.controls[state.turn] === playerId ? state.turn : playerId;

/** Whose bonus this phone picks now: the own one first. */
export const perkFor = (state: State, playerId: string): string | null => {
  const waiting = state.determination?.waiting.filter((id) => controls(state, playerId, id)) ?? [];
  return waiting.includes(playerId) ? playerId : (waiting[0] ?? null);
};

/** The survivor an input is about. */
export function actorOf(state: State, playerId: string, input: Input): string {
  switch (input.type) {
    case "watch":
    case "peek":
    case "takeover":
      return playerId;
    case "perk":
      return perkFor(state, playerId) ?? playerId;
    case "answer": {
      const offer = state.offers.find((o) => o.id === input.offer);
      if (offer && controls(state, playerId, offer.toId)) return offer.toId;
      return offer && controls(state, playerId, offer.fromId) ? offer.fromId : playerId;
    }
    default:
      return actingAs(state, playerId);
  }
}

/** Somebody gone or back: nobody plays for them, and they play for nobody. */
export function endControl(state: State, playerId: string): void {
  Reflect.deleteProperty(state.controls, playerId);
  Reflect.deleteProperty(state.declined, playerId);
  for (const [id, byId] of Object.entries(state.controls))
    if (byId === playerId) Reflect.deleteProperty(state.controls, id);
}
