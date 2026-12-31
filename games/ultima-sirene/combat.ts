/** Attacks and the molotov. The input is already validated. */
import {
  ABILITY,
  DICE_SHOW_MS,
  MOLOTOV,
  SAMPLE_KINDS,
  TRAPS,
  WEAPONS,
  ZOMBIES,
  type WeaponKind,
  type ZombieKind,
} from "./constants";
import type { PlaceId } from "./map";
import type { Item, State, Survivor, Zombie } from "./types";
import {
  addNoise,
  discardItem,
  fallIfEmpty,
  gainLevels,
  hurt,
  log,
  muffled,
  newItem,
  pickOne,
  putOnFloor,
  refuseOffer,
  rollDie,
  standingAt,
  survivorOf,
  trapAt,
  zombiesAt,
  type Ctx,
} from "./world";

/** The order in which the hits spill over: the weakest first. */
export const weakestFirst = (zombies: readonly Zombie[]): Zombie[] =>
  [...zombies].sort((a, b) => a.health - b.health || a.id - b.id);

/** Ramiro rolls one more die hand to hand; the determination may give another one. */
export const diceOf = (s: Survivor, kind: WeaponKind): number =>
  WEAPONS[kind].dice +
  (s.character === "ramiro" && WEAPONS[kind].range === 0 ? ABILITY.extraMeleeDice : 0) +
  (s.perk === "dice" ? 1 : 0);

function damageZombie(state: State, by: Survivor | undefined, zombie: Zombie, damage: number, kills: ZombieKind[]): void {
  zombie.health -= damage;
  if (zombie.health > 0) return;
  state.zombies.splice(state.zombies.indexOf(zombie), 1);
  kills.push(zombie.kind);
  if (by) by.stats.kills++;
}

/** Mission "sample": the first one of each kind leaves its sample where it fell. */
function dropSamples(state: State, kills: readonly ZombieKind[], place: PlaceId): void {
  if (state.mission !== "sample") return;
  for (const kind of SAMPLE_KINDS) {
    if (!kills.includes(kind) || state.progress.samples.includes(kind)) continue;
    state.progress.samples.push(kind);
    putOnFloor(state, place, newItem(state, "sample"));
    log(state, { type: "sample", kind, place });
  }
}

/** After the attack is told in the log. */
function rewardKills(state: State, by: Survivor | undefined, kills: readonly ZombieKind[], place: PlaceId): void {
  dropSamples(state, kills, place);
  if (by) gainLevels(state, by, kills.reduce((sum, kind) => sum + ZOMBIES[kind].levels, 0));
}

export function attack(
  state: State,
  ctx: Ctx,
  survivor: Survivor,
  weapon: Item & { kind: WeaponKind },
  place: PlaceId,
  targetId: number,
): void {
  const spec = WEAPONS[weapon.kind];
  const from = survivor.place;
  const offered = state.offers.find((o) => o.itemId === weapon.id);
  if (offered) refuseOffer(state, offered.id);
  if (weapon.charges !== null) weapon.charges--;

  const dice = Array.from({ length: diceOf(survivor, weapon.kind) }, () => rollDie(ctx));
  const kills: ZombieKind[] = [];
  let target = state.zombies.find((z) => z.id === targetId);
  for (let hits = dice.filter((d) => d >= spec.hits).length; hits > 0; hits--) {
    if (!target || target.health <= 0) target = weakestFirst(zombiesAt(state, place))[0];
    if (!target) break;
    damageZombie(state, survivor, target, spec.damage, kills);
  }

  const friendly: string[] = [];
  const wounded: Survivor[] = [];
  if (spec.range > 0) {
    for (const die of dice) {
      const others = standingAt(state, place).filter((s) => s !== survivor && s.health > 0);
      if (die !== 1 || others.length === 0) continue;
      const victim = pickOne(ctx, others);
      hurt(state, victim, 1);
      friendly.push(victim.playerId);
      wounded.push(victim);
    }
  }

  addNoise(state, from, muffled(state, spec.noise), survivor);
  state.diceUntil = ctx.now + DICE_SHOW_MS;
  log(state, {
    type: "attacked",
    playerId: survivor.playerId,
    weapon: weapon.kind,
    from,
    place,
    dice,
    hits: spec.hits,
    kills,
    friendly,
  });
  rewardKills(state, survivor, kills, place);
  for (const victim of wounded) fallIfEmpty(state, victim);
}

export function molotov(state: State, survivor: Survivor, item: Item, place: PlaceId): void {
  const from = survivor.place;
  discardItem(state, survivor, item.id);
  const kills: ZombieKind[] = [];
  const zombies = zombiesAt(state, place);
  for (const zombie of zombies) damageZombie(state, survivor, zombie, MOLOTOV.damage, kills);
  const victims = standingAt(state, place);
  for (const victim of victims) hurt(state, victim, MOLOTOV.damage);
  addNoise(state, place, muffled(state, MOLOTOV.noise), survivor);
  log(state, {
    type: "molotov",
    playerId: survivor.playerId,
    from,
    place,
    kills,
    friendly: victims.map((v) => v.playerId),
  });
  rewardKills(state, survivor, kills, place);
  for (const victim of victims) fallIfEmpty(state, victim);
}

/** A zombie walked into a place: the trap there, if any, hurts it. The levels go to who set it, wherever they are. */
export function springTrap(state: State, zombie: Zombie): void {
  const { place } = zombie;
  const trap = trapAt(state, place);
  if (!trap || trap.left === 0) return;
  trap.sprung = true;
  if (trap.left !== null) trap.left--;
  // All that this trap does in the same step is told together.
  let entry = state.log.find((e) => e.seq > state.stepLogStart && e.type === "trapped" && e.place === place);
  if (entry?.type !== "trapped") {
    log(state, { type: "trapped", trap: trap.kind, place, hurt: 0, kills: [] });
    entry = state.log.at(-1);
  }
  if (entry?.type !== "trapped") return;
  entry.hurt++;
  const owner = survivorOf(state, trap.playerId);
  const by = owner?.status === "dead" ? undefined : owner;
  const kills: ZombieKind[] = [];
  damageZombie(state, by, zombie, TRAPS[trap.kind].damage, kills);
  entry.kills.push(...kills);
  rewardKills(state, by, kills, place);
}

/** End of the walk of the horde: what was used up leaves the map. */
export function clearTraps(state: State): void {
  const used = state.traps.filter((t) => t.left === 0 || (t.left === null && t.sprung));
  state.itemDiscard.push(...used.map((t) => t.kind));
  state.traps = state.traps.filter((t) => !used.includes(t));
  for (const trap of state.traps) trap.sprung = false;
}
