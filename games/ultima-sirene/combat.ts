/** Attacks and the molotov. The input is already validated. */
import { MOLOTOV, WEAPONS, type WeaponKind, type ZombieKind } from "./constants";
import type { PlaceId } from "./map";
import type { Item, State, Survivor, Zombie } from "./types";
import {
  addNoise,
  fallIfEmpty,
  hurt,
  log,
  pickOne,
  refuseOffer,
  removeItem,
  rollDie,
  standingAt,
  wake,
  zombiesAt,
  type Ctx,
} from "./world";

/** The order in which the hits spill over: the weakest first. */
export const weakestFirst = (zombies: readonly Zombie[]): Zombie[] =>
  [...zombies].sort((a, b) => a.health - b.health || a.id - b.id);

function damageZombie(state: State, by: Survivor, zombie: Zombie, damage: number, kills: ZombieKind[]): void {
  zombie.health -= damage;
  if (zombie.health > 0) return;
  state.zombies.splice(state.zombies.indexOf(zombie), 1);
  kills.push(zombie.kind);
  by.stats.kills++;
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

  const dice = Array.from({ length: spec.dice }, () => rollDie(ctx));
  const kills: ZombieKind[] = [];
  const hit = new Set<Zombie>();
  let target = state.zombies.find((z) => z.id === targetId);
  for (let hits = dice.filter((d) => d >= spec.hits).length; hits > 0; hits--) {
    if (!target || target.health <= 0) target = weakestFirst(zombiesAt(state, place))[0];
    if (!target) break;
    hit.add(target);
    damageZombie(state, survivor, target, spec.damage, kills);
  }

  const friendly: string[] = [];
  const wounded: Survivor[] = [];
  if (spec.range > 0) {
    for (const die of dice) {
      const others = standingAt(state, place).filter((s) => s !== survivor && s.health > 0);
      if (die !== 1 || others.length === 0) continue;
      const victim = pickOne(ctx, others);
      hurt(victim, 1);
      friendly.push(victim.playerId);
      wounded.push(victim);
    }
  }

  addNoise(state, from, spec.noise, survivor);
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
  wake(state, [...hit].filter((z) => z.health > 0));
  for (const victim of wounded) fallIfEmpty(state, victim);
}

export function molotov(state: State, survivor: Survivor, item: Item, place: PlaceId): void {
  const from = survivor.place;
  removeItem(survivor, item.id);
  const kills: ZombieKind[] = [];
  const zombies = zombiesAt(state, place);
  for (const zombie of zombies) damageZombie(state, survivor, zombie, MOLOTOV.damage, kills);
  const victims = standingAt(state, place);
  for (const victim of victims) hurt(victim, MOLOTOV.damage);
  addNoise(state, place, MOLOTOV.noise, survivor);
  log(state, {
    type: "molotov",
    playerId: survivor.playerId,
    from,
    place,
    kills,
    friendly: victims.map((v) => v.playerId),
  });
  wake(state, zombies.filter((z) => z.health > 0));
  for (const victim of victims) fallIfEmpty(state, victim);
}
