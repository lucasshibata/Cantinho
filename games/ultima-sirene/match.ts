/** Setup, the start of the match, the rounds and how they end. */
import {
  BROADCAST,
  CHARACTER_IDS,
  CLOSED_DOOR_HP,
  energyAt,
  GROUPS_BY_PLAYERS,
  MAX_HEALTH,
  levelOf,
  type CharacterId,
} from "./constants";
import { gatePlaces, buildingsOf, doorIds, MISSIONS, RADIO_PLACE, type MissionId, type PlaceId } from "./map";
import { nextTurn, startOrder } from "./turns";
import type { State, Survivor } from "./types";
import {
  addNoise,
  checkDefeat,
  checkEscape,
  killDowned,
  log,
  newItem,
  newItemDeck,
  newZombieDeck,
  pickOne,
  shuffled,
  standingAt,
  type Ctx,
} from "./world";

export function createInitialState(playerIds: readonly string[], mission: MissionId = "radio"): State {
  return {
    phase: "setup",
    mission,
    picks: playerIds.map((playerId) => ({ playerId, character: null })),
    survivors: [],
    initialPlayers: playerIds.length,
    round: 0,
    order: { rolls: [], waiting: [] },
    turnOrder: [],
    turn: null,
    turnStartedAt: 0,
    gate: null,
    entrances: [...MISSIONS[mission].entrances],
    layout: MISSIONS[mission].layout,
    doors: [],
    zombies: [],
    noise: {},
    itemDeck: [],
    itemDiscard: [],
    zombieDeck: [],
    zombieDiscard: [],
    unexplored: buildingsOf(MISSIONS[mission].layout),
    floor: {},
    groups: [],
    progress: { id: mission, installed: 0, broadcast: null, escape: false },
    offers: [],
    hordeStep: null,
    destinations: {},
    result: null,
    endsAt: null,
    stepSeq: 0,
    absent: {},
    nextId: 1,
    log: [],
    logSeq: 0,
    stepLogStart: 0,
    attackCycles: {},
  };
}

/** `setup`. */
export function chooseMission(state: State, mission: MissionId): void {
  const { layout, entrances } = MISSIONS[mission];
  state.mission = mission;
  state.layout = layout;
  state.entrances = [...entrances];
  state.unexplored = buildingsOf(layout);
  state.progress.id = mission;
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
    xp: 0,
    done: false,
    noise: 0,
    searched: false,
    movedFree: false,
    decoyed: false,
    pending: null,
    stats: { kills: 0, damageTaken: 0, revives: 0, noise: 0 },
  };
}

function drawGroups(state: State, ctx: Ctx): void {
  const count = GROUPS_BY_PLAYERS[state.initialPlayers] ?? 2;
  state.groups = Array.from({ length: count }, () => pickOne(ctx, state.entrances));
}

function enterSurvivors(state: State, ctx: Ctx): void {
  state.phase = "survivors";
  state.hordeStep = null;
  state.destinations = {};
  state.attackCycles = {};
  log(state, { type: "round", round: state.round });
  const { broadcast, escape } = state.progress;
  if (broadcast && !escape && state.round >= broadcast.from) addNoise(state, RADIO_PLACE, BROADCAST.noise);
  nextTurn(state, ctx);
}

export function startMatch(state: State, ctx: Ctx): void {
  if (state.phase !== "setup") return;
  const mission = MISSIONS[state.mission];
  state.initialPlayers = state.picks.length;
  const gate = pickOne(ctx, gatePlaces(mission));
  state.gate = gate;
  state.entrances = [...mission.entrances];
  const free = shuffled(ctx, CHARACTER_IDS.filter((c) => !state.picks.some((p) => p.character === c)));
  for (const pick of state.picks) pick.character ??= free.pop() ?? null;
  state.survivors = state.picks.flatMap((p) => (p.character ? [newSurvivor(p.playerId, p.character, gate)] : []));
  state.doors = doorIds(state.layout).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: "closed", hp: CLOSED_DOOR_HP };
  });
  state.itemDeck = newItemDeck(state, ctx);
  state.zombieDeck = newZombieDeck(ctx);
  for (const { place, kind } of mission.items) (state.floor[place] ??= []).push(newItem(state, kind));
  startOrder(state, ctx);
}

/** After the order of the turns is settled. */
export function startRounds(state: State, ctx: Ctx): void {
  state.round = 1;
  drawGroups(state, ctx);
  enterSurvivors(state, ctx);
}

/** The transmission: somebody standing at the radio keeps it; otherwise it starts over. Once held, it is time to go. */
function holdBroadcast(state: State): void {
  const { broadcast, escape } = state.progress;
  if (!broadcast || escape || state.round < broadcast.from) return;
  if (standingAt(state, RADIO_PLACE).length === 0) {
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
    s.searched = false;
    s.movedFree = false;
    s.decoyed = false;
    s.energy = energyAt(levelOf(s.xp));
    s.done = false;
  }
  drawGroups(state, ctx);
  state.round++;
  enterSurvivors(state, ctx);
}
