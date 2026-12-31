/** The door of the rules: reading inputs, applying them and the clock. */
import { act, moveError, moveCost } from "./actions";
import { ABSENT_SKIP_MS, CHARACTERS, DIFFICULTIES, PERKS, type CharacterId, type Difficulty, type PerkId } from "./constants";
import { settlePerks } from "./determination";
import { nextHordeStep, startHorde } from "./horde";
import { chooseDifficulty, chooseMap, chooseMission, startMatch, startRounds } from "./match";
import { doorIds, MAPS, MISSIONS, isPlaceId, neighbors, type DoorId, type MapId, type MissionId, type PlaceId } from "./map";
import { actorOf, endControl } from "./takeover";
import { nextTurn, rollFor, settleOrder } from "./turns";
import type { Input, SetupMenu, State } from "./types";
import { SETUP_MENUS } from "./types";
import {
  checkDefeat,
  checkEscape,
  log,
  putOnFloor,
  refuseOffer,
  resolvePending,
  returnFound,
  survivorOf,
  sweepOffers,
  type Ctx,
} from "./world";

export type Outcome = { ok: true } | { ok: false; error: string };

const DOOR_IDS = new Set<string>(Object.values(MAPS).flatMap((m) => doorIds(m.layout)));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isInt = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isName = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 64;
const isPlace = (value: unknown): value is PlaceId => typeof value === "string" && isPlaceId(value);
const isDoor = (value: unknown): value is DoorId => typeof value === "string" && DOOR_IDS.has(value);
const isMission = (value: unknown): value is MissionId => typeof value === "string" && Object.hasOwn(MISSIONS, value);
const isMap = (value: unknown): value is MapId => typeof value === "string" && Object.hasOwn(MAPS, value);
const isDifficulty = (value: unknown): value is Difficulty =>
  typeof value === "string" && Object.hasOwn(DIFFICULTIES, value);
const isMenu = (value: unknown): value is SetupMenu => SETUP_MENUS.some((menu) => menu === value);
const isPerk = (value: unknown): value is PerkId => typeof value === "string" && Object.hasOwn(PERKS, value);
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
    case "roll":
    case "end_turn":
    case "research":
    case "depart":
    case "peek":
      return { type };
    case "menu":
      return raw.menu === null || isMenu(raw.menu) ? { type, menu: raw.menu } : null;
    case "setup_step":
      return raw.step === "match" || raw.step === "characters" ? { type, step: raw.step } : null;
    case "map":
      return isMap(raw.map) ? { type, map: raw.map } : null;
    case "difficulty":
      return isDifficulty(raw.difficulty) ? { type, difficulty: raw.difficulty } : null;
    case "perk":
      return isPerk(raw.perk) ? { type, perk: raw.perk } : null;
    case "takeover":
      return isName(raw.targetId) && typeof raw.accept === "boolean"
        ? { type, targetId: raw.targetId, accept: raw.accept }
        : null;
    case "mission":
      return isMission(raw.mission) ? { type, mission: raw.mission } : null;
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
    case "decoy":
    case "watch":
      return isPlace(raw.place) ? { type, place: raw.place } : null;
    case "revive":
      return isName(raw.targetId) ? { type, targetId: raw.targetId } : null;
    default:
      return null;
  }
}

/**
 * When the turn of a disconnected player ends, counted from the later of the drop and the turn; null
 * for who is here, or has somebody playing for them.
 */
const skipAt = (state: State, playerId: string): number | null => {
  const since = state.absent[playerId];
  return since === undefined || state.controls[playerId] !== undefined ? null : Math.max(since, state.turnStartedAt) + ABSENT_SKIP_MS;
};

/** With no person around, no turn is skipped (a table of bots, in tests, goes on). */
function someoneIsHere(state: State, ctx: Ctx): boolean {
  const people = state.survivors.filter((s) => !ctx.isBot(s.playerId));
  return people.length === 0 || people.some((s) => ctx.isConnected(s.playerId));
}

/** Nothing left to do: no energy, no choice or answer to wait for, no drink and nothing free. */
function isSpent(state: State, playerId: string): boolean {
  const s = survivorOf(state, playerId);
  if (!s || s.energy > 0 || s.pending) return false;
  if (s.character === "caique" && !s.decoyed) return false;
  if (moveCost(state, s) === 0 && neighbors(state.layout, s.place).some((to) => !moveError(state, s, to))) return false;
  return !s.items.some((i) => i.kind === "energy") && !state.offers.some((o) => o.fromId === playerId);
}

function endTurn(state: State, ctx: Ctx): void {
  const s = survivorOf(state, state.turn ?? "");
  // The offer of who stops playing goes with the turn.
  for (const offer of [...state.offers]) refuseOffer(state, offer.id);
  if (s) {
    resolvePending(state, s);
    s.done = true;
  }
  if (!nextTurn(state, ctx)) startHorde(state, ctx);
}

/** Passes the turn when who has it is done, spent, no longer standing or gone for too long. */
function checkTurn(state: State, ctx: Ctx): void {
  if (state.phase !== "survivors" || state.determination) return;
  const s = survivorOf(state, state.turn ?? "");
  const at = s ? skipAt(state, s.playerId) : null;
  const gone = at !== null && at <= ctx.now && someoneIsHere(state, ctx);
  if (!s || s.status !== "standing" || s.done || gone || isSpent(state, s.playerId)) endTurn(state, ctx);
}

/** After any change. */
function settle(state: State, ctx: Ctx): void {
  if (state.phase !== "survivors") return;
  settlePerks(state, ctx);
  sweepOffers(state);
  if (!checkDefeat(state, ctx) && !checkEscape(state, ctx)) checkTurn(state, ctx);
}

const refuse = (error: string): Outcome => ({ ok: false, error });

/** `setup`, VIP or TV: the lists of the match and the two steps. Null when the input is about something else. */
function configure(state: State, input: Input): Outcome | null {
  const { setup } = state;
  switch (input.type) {
    case "setup_step":
      state.setup = { step: input.step, menu: null };
      return { ok: true };
    case "menu":
    case "mission":
    case "map":
    case "difficulty":
      break;
    default:
      return null;
  }
  if (setup.step !== "match") return refuse("Volte para trocar a missão, o mapa ou a dificuldade");
  if (input.type === "mission") chooseMission(state, input.mission);
  else if (input.type === "map") chooseMap(state, input.map);
  else if (input.type === "difficulty") chooseDifficulty(state, input.difficulty);
  // Choosing closes the list, like any drop-down.
  setup.menu = input.type === "menu" ? input.menu : null;
  return { ok: true };
}

const CONFIGURES = new Set<Input["type"]>(["menu", "setup_step", "mission", "map", "difficulty"]);

function applySetup(state: State, playerId: string, input: Input, ctx: Ctx): Outcome {
  const pick = state.picks.find((p) => p.playerId === playerId);
  if (input.type === "start") {
    if (ctx.configurerId !== playerId) return refuse("Só o VIP começa a partida");
    if (state.setup.step !== "characters") return refuse("Primeiro escolham os sobreviventes");
    startMatch(state, ctx);
    return { ok: true };
  }
  if (input.type !== "character") {
    if (ctx.configurerId !== playerId && CONFIGURES.has(input.type)) return refuse("Só o VIP escolhe a partida");
    return configure(state, input) ?? refuse("A partida ainda não começou");
  }
  if (state.setup.step !== "characters") return refuse("Primeiro a missão e o mapa");
  if (!pick) return refuse("Você não está nesta partida");
  if (input.character !== null && state.picks.some((p) => p !== pick && p.character === input.character))
    return refuse("Esse sobrevivente já foi escolhido");
  pick.character = input.character;
  return { ok: true };
}

/** A refused input changes nothing. */
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Outcome {
  if (state.phase === "setup") return applySetup(state, playerId, input, ctx);
  const survivor = survivorOf(state, actorOf(state, playerId, input));
  if (!survivor || !survivorOf(state, playerId)) return refuse("Você não está nesta partida");
  if (state.phase === "order") {
    if (input.type !== "roll" || !state.order.waiting.includes(playerId)) return refuse("Espere os outros dados");
    rollFor(state, ctx, playerId);
    return { ok: true };
  }
  const error = act(state, ctx, survivor, input);
  if (error) return refuse(error);
  settle(state, ctx);
  return { ok: true };
}

/** The TV only chooses the mission, the map and the difficulty, and goes from one step to the other. */
export function applyHostInput(state: State, input: Input): Outcome {
  if (state.phase !== "setup") return refuse("A partida já começou");
  return configure(state, input) ?? refuse("A TV só escolhe a partida");
}

/**
 * The next moment something happens by itself. Turns have no time limit: in them, only the skip of a
 * disconnected player; one already due (nobody was here then) waits for `setConnected`.
 */
export function deadline(state: State, now: number): number | null {
  if (state.phase === "setup") return null;
  if (state.phase !== "survivors") return state.endsAt;
  if (state.determination) return state.determination.endsAt;
  const at = state.turn === null ? null : skipAt(state, state.turn);
  return at !== null && at > now ? at : null;
}

/** The clock of the match (the final screen is closed by who runs the room). */
export function onTimeout(state: State, ctx: Ctx): void {
  if (state.phase === "horde") {
    if (ctx.now >= (state.endsAt ?? 0)) nextHordeStep(state, ctx);
    return;
  }
  if (state.phase === "order") {
    if (ctx.now < (state.endsAt ?? 0)) return;
    if (state.order.waiting.length === 0) return startRounds(state, ctx);
    for (const id of [...state.order.waiting]) rollFor(state, ctx, id);
    return;
  }
  settle(state, ctx);
}

export function setConnected(state: State, playerId: string, connected: boolean, now: number): void {
  if (connected) {
    if (state.absent[playerId] !== undefined) {
      state.backAt[playerId] = now;
      endControl(state, playerId);
    }
    Reflect.deleteProperty(state.absent, playerId);
    Reflect.deleteProperty(state.absentRound, playerId);
    // Somebody is back: a skip that came due with nobody here waits once more.
    const at = state.turn === null ? null : skipAt(state, state.turn);
    if (at !== null && at <= now) state.turnStartedAt = now;
    return;
  }
  state.absent[playerId] ??= now;
  state.absentRound[playerId] ??= state.round;
  endControl(state, playerId);
  for (const offer of state.offers.filter((o) => o.toId === playerId)) refuseOffer(state, offer.id);
}

/** Gone for good: the survivor leaves the city, everything carried stays on the floor. */
export function removePlayer(state: State, playerId: string, ctx: Ctx): void {
  Reflect.deleteProperty(state.absent, playerId);
  Reflect.deleteProperty(state.absentRound, playerId);
  endControl(state, playerId);
  state.picks = state.picks.filter((p) => p.playerId !== playerId);
  const survivor = survivorOf(state, playerId);
  if (!survivor || state.phase === "final") return;
  returnFound(state, survivor);
  putOnFloor(state, survivor.place, ...survivor.items);
  state.survivors.splice(state.survivors.indexOf(survivor), 1);
  state.crew--;
  state.turnOrder = state.turnOrder.filter((id) => id !== playerId);
  log(state, { type: "left", playerId });
  if (checkDefeat(state, ctx)) return;
  if (state.phase === "order") {
    const { rolls, waiting } = state.order;
    const wasRolling = waiting.length > 0;
    state.order = { rolls: rolls.filter((r) => r.playerId !== playerId), waiting: waiting.filter((id) => id !== playerId) };
    if (wasRolling) settleOrder(state, ctx);
  }
  settle(state, ctx);
}
