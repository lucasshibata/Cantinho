/** The door of the rules: reading inputs, applying them and the clock. */
import { act } from "./actions";
import { ABSENT_READY_MS, CHARACTERS, SURVIVORS_MS, type CharacterId } from "./constants";
import { nextHordeStep, startHorde } from "./horde";
import { startMatch } from "./match";
import { doorIds, MISSIONS, PLACES, type DoorId, type PlaceId } from "./map";
import type { Input, State } from "./types";
import {
  checkDefeat,
  putOnFloor,
  refuseOffer,
  log,
  standing,
  survivorOf,
  sweepOffers,
  type Ctx,
} from "./world";

export type Outcome = { ok: true } | { ok: false; error: string };

const DOOR_IDS = new Set<string>(Object.values(MISSIONS).flatMap((m) => doorIds(m.layout)));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isInt = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isName = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 64;
const isPlace = (value: unknown): value is PlaceId => typeof value === "string" && Object.hasOwn(PLACES, value);
const isDoor = (value: unknown): value is DoorId => typeof value === "string" && DOOR_IDS.has(value);
const isCharacter = (value: unknown): value is CharacterId =>
  typeof value === "string" && Object.hasOwn(CHARACTERS, value);

function parseUse(raw: Record<string, unknown>): Input | null {
  const { item, targetId, weapon, place } = raw;
  if (!isInt(item)) return null;
  const input: Extract<Input, { type: "use" }> = { type: "use", item };
  if (targetId !== undefined) {
    if (!isName(targetId)) return null;
    input.targetId = targetId;
  }
  if (weapon !== undefined) {
    if (!isInt(weapon)) return null;
    input.weapon = weapon;
  }
  if (place !== undefined) {
    if (!isPlace(place)) return null;
    input.place = place;
  }
  return input;
}

export function parseInput(raw: unknown): Input | null {
  if (!isObject(raw)) return null;
  const { type, item } = raw;
  switch (type) {
    case "start":
    case "search":
    case "shout":
      return { type };
    case "character":
      return raw.character === null || isCharacter(raw.character) ? { type, character: raw.character } : null;
    case "move":
      return isPlace(raw.to) ? { type, to: raw.to } : null;
    case "open":
    case "close":
    case "reinforce":
      return isDoor(raw.door) ? { type, door: raw.door } : null;
    case "keep":
    case "pickup":
    case "drop":
    case "take":
    case "install":
      return isInt(item) ? { type, item } : null;
    case "attack":
      return isInt(item) && isPlace(raw.place) && isInt(raw.target)
        ? { type, item, place: raw.place, target: raw.target }
        : null;
    case "use":
      return parseUse(raw);
    case "give":
      return isInt(item) && isName(raw.toId) ? { type, item, toId: raw.toId } : null;
    case "answer":
      return isInt(raw.offer) && typeof raw.accept === "boolean"
        ? { type, offer: raw.offer, accept: raw.accept }
        : null;
    case "revive":
      return isName(raw.targetId) ? { type, targetId: raw.targetId } : null;
    case "ready":
      return typeof raw.ready === "boolean" ? { type, ready: raw.ready } : null;
    default:
      return null;
  }
}

/** When a disconnected player starts to count as ready. */
const readyAt = (state: State, playerId: string): number | null => {
  const since = state.absent[playerId];
  return since === undefined ? null : since + ABSENT_READY_MS;
};

/** Ends the phase of the survivors when everybody standing is done. */
function checkReady(state: State, ctx: Ctx): void {
  if (state.phase !== "survivors") return;
  // With no person around, only the clock ends the phase (a table of bots, in tests, goes on).
  const people = state.survivors.filter((s) => !ctx.isBot(s.playerId));
  if (people.length > 0 && !people.some((s) => ctx.isConnected(s.playerId))) return;
  const done = standing(state).every((s) => {
    const at = readyAt(state, s.playerId);
    return s.ready || (at !== null && at <= ctx.now);
  });
  if (done) startHorde(state, ctx);
}

/** After any change. */
function settle(state: State, ctx: Ctx): void {
  if (state.phase !== "survivors") return;
  sweepOffers(state);
  if (!checkDefeat(state, ctx)) checkReady(state, ctx);
}

const refuse = (error: string): Outcome => ({ ok: false, error });

function applySetup(state: State, playerId: string, input: Input, ctx: Ctx): Outcome {
  const pick = state.picks.find((p) => p.playerId === playerId);
  if (input.type === "start") {
    if (ctx.configurerId !== playerId) return refuse("Só o VIP começa a partida");
    startMatch(state, ctx);
    return { ok: true };
  }
  if (input.type !== "character") return refuse("A partida ainda não começou");
  if (!pick) return refuse("Você não está nesta partida");
  if (input.character !== null && state.picks.some((p) => p !== pick && p.character === input.character))
    return refuse("Esse sobrevivente já foi escolhido");
  pick.character = input.character;
  return { ok: true };
}

/** A refused input changes nothing. */
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Outcome {
  if (state.phase === "setup") return applySetup(state, playerId, input, ctx);
  const survivor = survivorOf(state, playerId);
  if (!survivor) return refuse("Você não está nesta partida");
  const error = act(state, ctx, survivor, input);
  if (error) return refuse(error);
  settle(state, ctx);
  return { ok: true };
}

const FIRST_LOOK_MS = 1_000;

/** The next moment something happens by itself. */
export function deadline(state: State, now: number): number | null {
  if (state.phase === "setup") return null;
  if (state.phase !== "survivors") return state.endsAt;
  const times = [state.endsAt ?? now, ...state.offers.map((o) => o.endsAt)];
  // One look right after the phase starts, for who was already gone when it did.
  const firstLook = (state.endsAt ?? now) - SURVIVORS_MS + FIRST_LOOK_MS;
  for (const s of standing(state)) {
    const at = readyAt(state, s.playerId);
    if (at === null || s.ready) continue;
    if (at > now) times.push(at);
    else if (firstLook > now) times.push(firstLook);
  }
  return Math.min(...times);
}

/** The clock of the match (the final screen is closed by who runs the room). */
export function onTimeout(state: State, ctx: Ctx): void {
  if (state.phase === "horde") {
    if (ctx.now >= (state.endsAt ?? 0)) nextHordeStep(state, ctx);
    return;
  }
  if (state.phase !== "survivors") return;
  for (const offer of [...state.offers]) if (offer.endsAt <= ctx.now) refuseOffer(state, offer.id);
  if (ctx.now >= (state.endsAt ?? 0)) {
    for (const s of standing(state)) s.ready = true;
    startHorde(state, ctx);
  } else checkReady(state, ctx);
}

export function setConnected(state: State, playerId: string, connected: boolean, now: number): void {
  if (connected) Reflect.deleteProperty(state.absent, playerId);
  else state.absent[playerId] ??= now;
}

/** Gone for good: the survivor leaves the city, everything carried stays on the floor. */
export function removePlayer(state: State, playerId: string, ctx: Ctx): void {
  Reflect.deleteProperty(state.absent, playerId);
  state.picks = state.picks.filter((p) => p.playerId !== playerId);
  const survivor = survivorOf(state, playerId);
  if (!survivor || state.phase === "final") return;
  if (survivor.pending?.type === "search") state.stock[survivor.pending.building].push(...survivor.pending.options);
  putOnFloor(state, survivor.place, ...survivor.items);
  state.survivors.splice(state.survivors.indexOf(survivor), 1);
  sweepOffers(state);
  log(state, { type: "left", playerId });
  if (!checkDefeat(state, ctx)) checkReady(state, ctx);
}
