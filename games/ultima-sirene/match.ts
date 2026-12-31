/** Setup, the start of the match, the rounds and how they end. */
import {
  BROADCAST,
  CHARACTER_IDS,
  CLOSED_DOOR_HP,
  energyAt,
  DIFFICULTIES,
  GROUPS_BY_PLAYERS,
  MAX_HEALTH,
  type CharacterId,
  type Difficulty,
} from "./constants";
import { drawEvent } from "./events";
import { gatePlaces, buildingsOf, doorIds, MAPS, MISSIONS, type MapId, type MissionId, type PlaceId } from "./map";
import { nextTurn, startOrder } from "./turns";
import type { State, Survivor } from "./types";
import {
  addNoise,
  checkDefeat,
  checkEscape,
  hasEvent,
  killDowned,
  log,
  newItem,
  newEventDeck,
  newItemDeck,
  newZombieDeck,
  pickOne,
  roundEnergy,
  shuffled,
  standingAt,
  type Ctx,
} from "./world";

export function createInitialState(playerIds: readonly string[], mission: MissionId = "radio", map: MapId = "grid"): State {
  return {
    phase: "setup",
    setup: { step: "match", menu: null },
    mission,
    map,
    difficulty: "normal",
    picks: playerIds.map((playerId) => ({ playerId, character: null })),
    survivors: [],
    initialPlayers: playerIds.length,
    crew: playerIds.length,
    round: 0,
    order: { rolls: [], waiting: [] },
    turnOrder: [],
    turn: null,
    turnStartedAt: 0,
    gate: null,
    entrances: [...MAPS[map].entrances],
    layout: MAPS[map].layout,
    doors: [],
    zombies: [],
    traps: [],
    noise: {},
    itemDeck: [],
    itemDiscard: [],
    zombieDeck: [],
    zombieDiscard: [],
    unexplored: buildingsOf(MAPS[map].layout),
    floor: {},
    groups: [],
    event: null,
    eventDeck: [],
    eventDiscard: [],
    progress: { id: mission, installed: 0, broadcast: null, samples: [], research: 0, escape: false },
    determination: null,
    offers: [],
    hordeStep: null,
    diceUntil: 0,
    destinations: {},
    result: null,
    endsAt: null,
    stepSeq: 0,
    absent: {},
    absentRound: {},
    backAt: {},
    controls: {},
    declined: {},
    nextId: 1,
    log: [],
    logSeq: 0,
    stepLogStart: 0,
    attackCycles: {},
  };
}

/** `setup`. */
export function chooseMission(state: State, mission: MissionId): void {
  state.mission = mission;
  state.progress.id = mission;
}

/** `setup`. */
export function chooseMap(state: State, map: MapId): void {
  const { layout, entrances } = MAPS[map];
  state.map = map;
  state.layout = layout;
  state.entrances = [...entrances];
  state.unexplored = buildingsOf(layout);
}

/** `setup`. */
export function chooseDifficulty(state: State, difficulty: Difficulty): void {
  state.difficulty = difficulty;
}

function newSurvivor(playerId: string, character: CharacterId, place: PlaceId): Survivor {
  return {
    playerId,
    character,
    place,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    energy: energyAt(1),
    status: "standing",
    falls: 0,
    downRound: null,
    items: [],
    level: 0,
    done: false,
    noise: 0,
    searched: [],
    movedFree: false,
    decoyed: false,
    researched: false,
    perk: null,
    watched: false,
    peeked: null,
    pending: null,
    stats: { kills: 0, damageTaken: 0, revives: 0, noise: 0 },
  };
}

/** The difficulty never leaves less than one group; the event of silence does. */
function drawGroups(state: State, ctx: Ctx): void {
  const usual = Math.max(1, (GROUPS_BY_PLAYERS[state.initialPlayers] ?? 2) + DIFFICULTIES[state.difficulty].groups);
  const count = usual - (hasEvent(state, "silence") ? 1 : 0);
  const blocked = hasEvent(state, "roadblock") ? state.event?.place : null;
  const open = state.entrances.filter((entrance) => entrance !== blocked);
  state.groups = Array.from({ length: count }, () => pickOne(ctx, open));
}

/** The number of the round is already the new one. */
function enterSurvivors(state: State, ctx: Ctx): void {
  state.phase = "survivors";
  state.hordeStep = null;
  state.destinations = {};
  state.attackCycles = {};
  log(state, { type: "round", round: state.round });
  drawEvent(state, ctx);
  drawGroups(state, ctx);
  const { broadcast, escape } = state.progress;
  if (broadcast && !escape && state.round >= broadcast.from) addNoise(state, MISSIONS.radio.objective, BROADCAST.noise);
  nextTurn(state, ctx);
}

export function startMatch(state: State, ctx: Ctx): void {
  if (state.phase !== "setup") return;
  const mission = MISSIONS[state.mission];
  const map = MAPS[state.map];
  state.initialPlayers = state.crew = state.picks.length;
  const gate = pickOne(ctx, gatePlaces(map));
  state.gate = gate;
  state.entrances = [...map.entrances];
  const free = shuffled(ctx, CHARACTER_IDS.filter((c) => !state.picks.some((p) => p.character === c)));
  for (const pick of state.picks) pick.character ??= free.pop() ?? null;
  state.survivors = state.picks.flatMap((p) => (p.character ? [newSurvivor(p.playerId, p.character, gate)] : []));
  state.doors = doorIds(state.layout).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: "closed", hp: CLOSED_DOOR_HP };
  });
  state.itemDeck = newItemDeck(state, ctx);
  state.zombieDeck = newZombieDeck(ctx);
  state.eventDeck = newEventDeck(ctx);
  for (const { place, kind } of mission.items) (state.floor[place] ??= []).push(newItem(state, kind));
  startOrder(state, ctx);
}

/** After the order of the turns is settled. */
export function startRounds(state: State, ctx: Ctx): void {
  state.round = 1;
  enterSurvivors(state, ctx);
}

/** The transmission: somebody standing at the radio keeps it; otherwise it starts over. Once held, it is time to go. */
function holdBroadcast(state: State): void {
  const { broadcast, escape } = state.progress;
  if (!broadcast || escape || state.round < broadcast.from) return;
  if (standingAt(state, MISSIONS.radio.objective).length === 0) {
    state.progress.broadcast = { from: state.round + 1, held: 0 };
    log(state, { type: "broadcast", what: "restarted" });
    return;
  }
  broadcast.held++;
  state.progress.escape = broadcast.held >= BROADCAST.rounds;
  log(state, { type: "broadcast", what: state.progress.escape ? "done" : "held" });
}

export function endRound(state: State, ctx: Ctx): void {
  killDowned(state);
  holdBroadcast(state);
  if (checkDefeat(state, ctx) || checkEscape(state, ctx)) return;
  state.noise = {};
  for (const s of state.survivors) {
    s.noise = 0;
    s.movedFree = false;
    s.decoyed = false;
    s.researched = false;
    s.watched = false;
    s.peeked = null;
    s.energy = roundEnergy(s);
    s.done = false;
  }
  state.round++;
  enterSurvivors(state, ctx);
}
