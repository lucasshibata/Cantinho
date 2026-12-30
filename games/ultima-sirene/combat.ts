/** Attacks and the molotov. The input is already validated. */
import { ABILITY, DICE_SHOW_MS, MOLOTOV, WEAPONS, ZOMBIES, type WeaponKind, type ZombieKind } from "./constants";
import type { PlaceId } from "./map";
import type { Item, State, Survivor, Zombie } from "./types";
import {
  addNoise,
  discardItem,
  fallIfEmpty,
  gainXp,
  hurt,
  log,
  pickOne,
  refuseOffer,
  rollDie,
  standingAt,
  zombiesAt,
  type Ctx,
} from "./world";

/** The order in which the hits spill over: the weakest first. */
export const weakestFirst = (zombies: readonly Zombie[]): Zombie[] =>
  [...zombies].sort((a, b) => a.health - b.health || a.id - b.id);

/** Ramiro rolls one more die hand to hand. */
export const diceOf = (s: Survivor, kind: WeaponKind): number =>
  WEAPONS[kind].dice + (s.character === "ramiro" && WEAPONS[kind].range === 0 ? ABILITY.extraMeleeDice : 0);

function damageZombie(state: State, by: Survivor, zombie: Zombie, damage: number, kills: ZombieKind[]): void {
  zombie.health -= damage;
  if (zombie.health > 0) return;
  state.zombies.splice(state.zombies.indexOf(zombie), 1);
  kills.push(zombie.kind);
  by.stats.kills++;
}

/** After the attack is told in the log. */
const rewardKills = (state: State, by: Survivor, kills: readonly ZombieKind[]): void =>
  gainXp(state, by, kills.reduce((sum, kind) => sum + ZOMBIES[kind].xp, 0));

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

  addNoise(state, from, spec.noise, survivor);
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
  rewardKills(state, survivor, kills);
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
  addNoise(state, place, MOLOTOV.noise, survivor);
  log(state, {
    type: "molotov",
    playerId: survivor.playerId,
    from,
    place,
    kills,
    friendly: victims.map((v) => v.playerId),
  });
  rewardKills(state, survivor, kills);
  for (const victim of victims) fallIfEmpty(state, victim);
}
