/** Setup, the start of the match, the rounds and how they end. */
import {
  BROADCAST,
  CHARACTER_IDS,
  CHARACTERS,
  CLOSED_DOOR_HP,
  ENERGY_PER_ROUND,
  GROUPS_BY_PLAYERS,
  MAX_HEALTH,
  ROUNDS,
  STARTING_WEAPON,
  SURVIVORS_MS,
  ZOMBIES,
  type CharacterId,
} from "./constants";
import { BUILDING_IDS, doorIds, MISSIONS, RADIO_PLACE, STOCK, type BuildingId, type MissionId, type PlaceId } from "./map";
import type { Item, State, Survivor, Zombie } from "./types";
import {
  addNoise,
  checkDefeat,
  finish,
  killDowned,
  log,
  newItem,
  pickOne,
  shuffled,
  standing,
  standingAt,
  type Ctx,
} from "./world";

export function createInitialState(playerIds: readonly string[], mission: MissionId = "radio"): State {
  const stock = {} as Record<BuildingId, Item[]>;
  for (const building of BUILDING_IDS) stock[building] = [];
  return {
    phase: "setup",
    mission,
    picks: playerIds.map((playerId) => ({ playerId, character: null })),
    survivors: [],
    initialPlayers: playerIds.length,
    round: 0,
    layout: MISSIONS[mission].layout,
    doors: [],
    zombies: [],
    noise: {},
    stock,
    floor: {},
    groups: [],
    progress: { id: mission, installed: 0, broadcast: null },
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

export const newZombie = (state: State, kind: Zombie["kind"], place: PlaceId, dormant = false): Zombie => ({
  id: state.nextId++,
  kind,
  place,
  health: ZOMBIES[kind].health,
  dormant,
});

function newSurvivor(state: State, playerId: string, character: CharacterId): Survivor {
  return {
    playerId,
    character,
    place: MISSIONS[state.mission].start,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    energy: ENERGY_PER_ROUND,
    status: "standing",
    falls: 0,
    downRound: null,
    items: [newItem(state, STARTING_WEAPON), newItem(state, CHARACTERS[character].item)],
    ready: false,
    noise: 0,
    searched: false,
    pending: null,
    stats: { kills: 0, damageTaken: 0, revives: 0, noise: 0 },
  };
}

function drawGroups(state: State, ctx: Ctx): void {
  const count = GROUPS_BY_PLAYERS[state.initialPlayers] ?? 2;
  state.groups = Array.from({ length: count }, () => pickOne(ctx, MISSIONS[state.mission].entrances));
}

function enterSurvivors(state: State, ctx: Ctx): void {
  state.phase = "survivors";
  state.hordeStep = null;
  state.destinations = {};
  state.attackCycles = {};
  state.endsAt = ctx.now + SURVIVORS_MS;
  state.stepSeq++;
  log(state, { type: "round", round: state.round });
  const { broadcast } = state.progress;
  if (broadcast && state.round >= broadcast.from) addNoise(state, RADIO_PLACE, BROADCAST.noise);
}

export function startMatch(state: State, ctx: Ctx): void {
  if (state.phase !== "setup") return;
  const mission = MISSIONS[state.mission];
  state.initialPlayers = state.picks.length;
  const free = shuffled(ctx, CHARACTER_IDS.filter((c) => !state.picks.some((p) => p.character === c)));
  for (const pick of state.picks) pick.character ??= free.pop() ?? null;
  state.survivors = state.picks.flatMap((p) => (p.character ? [newSurvivor(state, p.playerId, p.character)] : []));
  state.doors = doorIds(state.layout).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: "closed", hp: CLOSED_DOOR_HP };
  });
  for (const building of BUILDING_IDS)
    state.stock[building] = shuffled(ctx, STOCK[building]).map((kind) => newItem(state, kind));
  for (const { place, kind } of mission.items) (state.floor[place] ??= []).push(newItem(state, kind));
  state.zombies = mission.sleepers.map((place) => newZombie(state, "walker", place, true));
  state.round = 1;
  drawGroups(state, ctx);
  enterSurvivors(state, ctx);
}

/** The transmission: somebody standing at the radio keeps it; otherwise it starts over. */
function holdBroadcast(state: State): boolean {
  const { broadcast } = state.progress;
  if (!broadcast || state.round < broadcast.from) return false;
  if (standingAt(state, RADIO_PLACE).length === 0) {
    state.progress.broadcast = { from: state.round + 1, held: 0 };
    log(state, { type: "broadcast", what: "restarted" });
    return false;
  }
  broadcast.held++;
  log(state, { type: "broadcast", what: "held" });
  return broadcast.held >= BROADCAST.rounds;
}

export function endRound(state: State, ctx: Ctx): void {
  killDowned(state);
  if (holdBroadcast(state) && standing(state).length > 0) return finish(state, ctx, "won");
  if (checkDefeat(state, ctx)) return;
  if (state.round >= ROUNDS) return finish(state, ctx, "out_of_time");
  state.noise = {};
  for (const s of state.survivors) {
    s.noise = 0;
    s.searched = false;
    s.energy = ENERGY_PER_ROUND;
    s.ready = false;
  }
  drawGroups(state, ctx);
  state.round++;
  enterSurvivors(state, ctx);
}
