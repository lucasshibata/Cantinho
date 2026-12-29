/** The turn of the zombies, in the steps the TV animates: shout, attack, move, arrive. */
import {
  ARRIVALS,
  COLOSSUS_ROUND,
  HORDE_STEP_MS,
  MAX_ZOMBIES,
  SHOUT_NOISE,
  SHOUT_RANGE,
  ZOMBIES,
  type Group,
  type ZombieKind,
} from "./constants";
import { doorBetween, isPassable, zombieDistances, zombieNextStep, type PlaceId } from "./map";
import { endRound, newZombie } from "./match";
import type { HordeStep, State, Survivor, Zombie } from "./types";
import {
  addNoise,
  checkDefeat,
  fallIfEmpty,
  hurt,
  log,
  resolvePending,
  rollDie,
  standing,
  standingAt,
  wakeBuilding,
  type Ctx,
} from "./world";

const distancesFrom = (state: State, place: PlaceId) => zombieDistances(state.layout, state.doors, place);

const awake = (state: State): Zombie[] => state.zombies.filter((z) => !z.dormant).sort((a, b) => a.id - b.id);

/** Screamers near a standing survivor shout. Returns who did: they don't move in this phase. */
function shout(state: State): Set<number> {
  const shouted = new Set<number>();
  for (const zombie of awake(state).filter((z) => z.kind === "screamer")) {
    const distances = distancesFrom(state, zombie.place);
    const away = (s: Survivor) => distances.get(s.place) ?? Infinity;
    // Stable sort: ties stay in the order of joining.
    const nearest = standing(state).sort((a, b) => away(a) - away(b))[0];
    if (!nearest || away(nearest) > SHOUT_RANGE) continue;
    addNoise(state, nearest.place, SHOUT_NOISE);
    log(state, { type: "screamed", from: zombie.place, place: nearest.place });
    shouted.add(zombie.id);
  }
  return shouted;
}

/** Noise of the round plus the standing survivors there. */
export const alertOf = (state: State, place: PlaceId): number =>
  (state.noise[place] ?? 0) + standingAt(state, place).length;

/** The place with the highest alert minus distance; then the nearest, then the order of the map. */
function alertTarget(state: State, from: PlaceId): PlaceId | null {
  const distances = distancesFrom(state, from);
  let best: { place: PlaceId; score: number; distance: number } | null = null;
  for (const place of state.layout.places) {
    const alert = alertOf(state, place);
    const distance = distances.get(place);
    if (alert <= 0 || distance === undefined) continue;
    const score = alert - distance;
    if (!best || score > best.score || (score === best.score && distance < best.distance))
      best = { place, score, distance };
  }
  return best?.place ?? null;
}

/** The standing survivor with the least health; then the nearest, then the order of joining. */
function preyOf(state: State, from: PlaceId): PlaceId | null {
  const distances = distancesFrom(state, from);
  const away = (s: Survivor) => distances.get(s.place) ?? Infinity;
  return standing(state).sort((a, b) => a.health - b.health || away(a) - away(b))[0]?.place ?? null;
}

/** Where each zombie goes. Who is already with survivors stays (its destination is where it is). */
export function chooseDestinations(state: State, shouted: ReadonlySet<number>): Record<number, PlaceId> {
  const destinations: Record<number, PlaceId> = {};
  for (const zombie of awake(state)) {
    if (shouted.has(zombie.id)) continue;
    const target =
      standingAt(state, zombie.place).length > 0
        ? zombie.place
        : zombie.kind === "sniffer"
          ? preyOf(state, zombie.place)
          : alertTarget(state, zombie.place);
    if (target) destinations[zombie.id] = target;
  }
  return destinations;
}

/** One attack on the next survivor of the cycle of the place. */
function bite(state: State, zombie: Zombie): boolean {
  const { place } = zombie;
  const { damage } = ZOMBIES[zombie.kind];
  if (damage <= 0 || standingAt(state, place).length === 0) return false;
  const cycle = (state.attackCycles[place] ??= {
    order: standingAt(state, place)
      .sort((a, b) => b.noise - a.noise || b.health - a.health)
      .map((s) => s.playerId),
    next: 0,
  });
  for (let tries = 0; tries < cycle.order.length; tries++) {
    const at = (cycle.next + tries) % cycle.order.length;
    const victim = standingAt(state, place).find((s) => s.playerId === cycle.order[at]);
    if (!victim) continue;
    cycle.next = at + 1;
    const { absorbed, lost } = hurt(victim, damage);
    log(state, { type: "bitten", playerId: victim.playerId, by: zombie.kind, place, damage: lost, absorbed });
    fallIfEmpty(state, victim);
    return true;
  }
  return false;
}

function attackStep(state: State): boolean {
  let happened = false;
  for (const zombie of awake(state)) {
    if (state.destinations[zombie.id] === zombie.place && bite(state, zombie)) happened = true;
  }
  return happened;
}

/** Equal moves of the same step are told together. */
function logMove(state: State, kind: ZombieKind, from: PlaceId, to: PlaceId): void {
  for (const entry of state.log) {
    if (
      entry.seq > state.stepLogStart &&
      entry.type === "zombies_moved" &&
      entry.kind === kind &&
      entry.from === from &&
      entry.to === to
    ) {
      entry.count++;
      return;
    }
  }
  log(state, { type: "zombies_moved", kind, count: 1, from, to });
}

function moveZombie(state: State, zombie: Zombie, to: PlaceId): boolean {
  const spec = ZOMBIES[zombie.kind];
  let moves = spec.moves;
  let happened = false;
  while (moves > 0 && zombie.place !== to) {
    const next = zombieNextStep(state.layout, state.doors, zombie.place, to);
    if (!next) break;
    const door = doorBetween(state.doors, zombie.place, next);
    if (door && !isPassable(door)) {
      door.hp = Math.max(0, door.hp - spec.doorDamage);
      const destroyed = door.hp === 0;
      if (destroyed) door.state = "destroyed";
      log(state, { type: "door_hit", door: door.id, damage: spec.doorDamage, destroyed });
      if (destroyed)
        wakeBuilding(state, door);
      return true;
    }
    logMove(state, zombie.kind, zombie.place, next);
    zombie.place = next;
    moves--;
    happened = true;
    if (standingAt(state, next).length > 0) {
      // Who arrives waits for the next round; a sniffer with movement left bites now.
      if (zombie.kind === "sniffer" && moves > 0) bite(state, zombie);
      break;
    }
  }
  return happened;
}

function moveStep(state: State): boolean {
  const movers = awake(state).flatMap((zombie) => {
    const to = state.destinations[zombie.id];
    if (!to || to === zombie.place) return [];
    return [{ zombie, to, distance: distancesFrom(state, to).get(zombie.place) ?? Infinity }];
  });
  movers.sort((a, b) => a.distance - b.distance || a.zombie.id - b.zombie.id);
  let happened = false;
  for (const { zombie, to } of movers) if (moveZombie(state, zombie, to)) happened = true;
  return happened;
}

export const arrivalTier = (round: number): readonly Group[] => {
  const tier = [...ARRIVALS].reverse().find((t) => t.from <= round) ?? ARRIVALS[0];
  return tier?.groups ?? [];
};

/** Lets in what fits under the cap (the colossus always enters). Returns what did. */
function enter(state: State, place: PlaceId, group: Group): Group {
  const entered: Group = {};
  for (const [kind, count] of Object.entries(group) as [ZombieKind, number][]) {
    for (let i = 0; i < count; i++) {
      if (kind !== "colossus" && state.zombies.length >= MAX_ZOMBIES) break;
      state.zombies.push(newZombie(state, kind, place));
      entered[kind] = (entered[kind] ?? 0) + 1;
    }
  }
  return entered;
}

function arriveStep(state: State, ctx: Ctx): boolean {
  let happened = false;
  const arrive = (place: PlaceId, die: number | null, group: Group) => {
    const zombies = enter(state, place, group);
    if (Object.keys(zombies).length === 0) return;
    log(state, { type: "arrived", place, die, zombies });
    happened = true;
  };
  const first = state.groups[0];
  if (state.round === COLOSSUS_ROUND && first) arrive(first, null, { colossus: 1 });
  for (const place of state.groups) {
    const die = rollDie(ctx);
    arrive(place, die, arrivalTier(state.round)[die - 1] ?? {});
  }
  return happened;
}

const STEPS: readonly HordeStep[] = ["shout", "attack", "move", "arrive"];

function runStep(state: State, ctx: Ctx, step: HordeStep): boolean {
  switch (step) {
    case "shout": {
      const shouted = shout(state);
      state.destinations = chooseDestinations(state, shouted);
      return shouted.size > 0;
    }
    case "attack":
      return attackStep(state);
    case "move":
      return moveStep(state);
    case "arrive":
      return arriveStep(state, ctx);
  }
}

/** Runs the next step where something happens; after the last one, the round ends. */
function runFrom(state: State, ctx: Ctx, index: number): void {
  for (const step of STEPS.slice(index)) {
    state.hordeStep = step;
    state.stepLogStart = state.logSeq;
    const happened = runStep(state, ctx, step);
    if (happened) {
      state.stepSeq++;
      state.endsAt = ctx.now + HORDE_STEP_MS[step];
    }
    if (checkDefeat(state, ctx)) return;
    if (happened) return;
  }
  endRound(state, ctx);
}

export function startHorde(state: State, ctx: Ctx): void {
  if (state.phase !== "survivors") return;
  state.offers = [];
  for (const s of state.survivors) resolvePending(state, s);
  state.phase = "horde";
  state.attackCycles = {};
  runFrom(state, ctx, 0);
}

export function nextHordeStep(state: State, ctx: Ctx): void {
  if (state.phase !== "horde" || !state.hordeStep) return;
  runFrom(state, ctx, STEPS.indexOf(state.hordeStep) + 1);
}
