/**
 * Bots, made for testing alone: simple teammates that fight, revive, heal, bring the mission items and
 * finish the mission. They read only what a phone gets (`Actions`, own items) and what is on the table.
 */
import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  CARD_SHOW_MS,
  INVENTORY_SLOTS,
  isMissionItem,
  isTrap,
  isWeapon,
  WEAPONS,
  ZOMBIES,
  SAMPLE_KINDS,
  type ItemKind,
  type PerkId,
} from "./constants";
import { costs, doorBetween, isPassable, isSearchable, MISSIONS, neighbors, type PlaceId } from "./map";
import { buildActions } from "./options";
import type { Actions, AttackTarget, Input, Item, State, Survivor } from "./types";
import { standing, survivorOf, zombiesAt, type Ctx } from "./world";

/** Reaction time, in ms. */
const DELAY = { min: 900, max: 2_000 } as const;
/** At this health (or less) somebody is worth a bandage. */
const HURT = 3;
/** Bots stop searching with this many items, to have room for a part. */
const ENOUGH_ITEMS = 4;
/** Extra cost, in the choice of the way, of a closed door and of each zombie. */
const DOOR_COST = 1;
const ZOMBIE_COST = 1;
/** Bots set a trap with a zombie at this many steps. */
const TRAP_RANGE = 3;

/** Without a weapon better than this, bots look for one before anything else. */
const ARMED = 1;

const KEEP: Partial<Record<ItemKind, number>> = {
  medkit: 8, bandage: 7, vest: 7, energy: 4, ammo: 3, molotov: 1, alarm: 1, planks: 1, flashlight: 2, fuel: 1,
  bear_trap: 2, wire: 2, mine: 2,
};

/** Expected damage of one attack. */
const strength = (kind: ItemKind): number => {
  if (!isWeapon(kind)) return 0;
  const { dice, hits, damage } = WEAPONS[kind];
  return (dice * (7 - hits) * damage) / 6;
};

export const itemValue = (item: Item): number => {
  if (isMissionItem(item.kind)) return 100;
  if (item.charges === 0) return 0;
  return isWeapon(item.kind) ? 3 * strength(item.kind) : (KEEP[item.kind] ?? 0);
};

const best = <T>(list: readonly T[], score: (value: T) => number): T | undefined =>
  list.reduce<T | undefined>((top, value) => (top === undefined || score(value) > score(top) ? value : top), undefined);

/** Never shoots where it may hit a friend; whoever is in the same place comes first. */
function attackInput(s: Survivor, actions: Actions): Input | null {
  const choices = actions.attacks
    .filter((a) => a.blocked === null)
    .flatMap((a) => {
      const weapon = s.items.find((i) => i.id === a.item);
      return a.targets
        .filter((t: AttackTarget) => t.atRisk.length === 0)
        .map((target) => ({
          item: a.item,
          target,
          score: (target.place === s.place ? 100 : 0) + (weapon ? strength(weapon.kind) : 0),
        }));
    });
  const choice = best(choices, (c) => c.score);
  if (!choice) return null;
  const zombie = best(choice.target.zombies, (z) => ZOMBIES[z.kind].damage / z.health);
  return zombie ? { type: "attack", item: choice.item, place: choice.target.place, target: zombie.id } : null;
}

function healInput(state: State, s: Survivor, actions: Actions): Input | null {
  for (const use of actions.uses) {
    if (use.blocked !== null) continue;
    const target = best(
      use.healTargets.flatMap((id) => survivorOf(state, id) ?? []).filter((o) => o.health <= HURT),
      (o) => -o.health,
    );
    if (target) return { type: "use", item: use.item, targetId: target.playerId };
    const empty = use.weapons.find((id) => s.items.find((i) => i.id === id)?.charges === 0);
    if (empty !== undefined) return { type: "use", item: use.item, weapon: empty };
  }
  return null;
}

/** Nothing better than bare hands: worth searching even with a full backpack (the worst item is left). */
const unarmed = (s: Survivor): boolean => !s.items.some((i) => i.charges !== 0 && strength(i.kind) >= ARMED);

/** The nearest room to search, without zombies. None when the pile of items is over. */
function nearestStock(state: State, s: Survivor): PlaceId | undefined {
  if (state.itemDeck.length + state.itemDiscard.length === 0) return undefined;
  const away = costs(state.layout, s.place, () => 1);
  return best(
    state.layout.places.filter((p) => isSearchable(state.layout, p) && !s.searched.includes(p) && zombiesAt(state, p).length === 0),
    (p) => -(away.get(p) ?? Infinity),
  );
}

/** Mission "sample": the nearest zombie that still has a sample to give. */
function nearestPrey(state: State, s: Survivor): PlaceId | undefined {
  if (state.mission !== "sample") return undefined;
  const wanted = SAMPLE_KINDS.filter((kind) => !state.progress.samples.includes(kind));
  const away = costs(state.layout, s.place, () => 1);
  return best(
    state.zombies.filter((z) => wanted.some((kind) => kind === z.kind)),
    (z) => -(away.get(z.place) ?? Infinity),
  )?.place;
}

/**
 * Where this bot should be: at the gate in the end, with who is down, looking for a weapon, at a mission
 * item, or where the mission ends.
 */
export function goalOf(state: State, isBot: (id: string) => boolean, s: Survivor): PlaceId {
  const { objective, total } = MISSIONS[state.mission];
  if (state.progress.escape && state.gate) return state.gate;
  if (s.items.some((i) => isMissionItem(i.kind))) return objective;
  const bots = standing(state).filter((o) => isBot(o.playerId) && !o.items.some((i) => isMissionItem(i.kind)));
  const down = state.survivors.filter((o) => o.status === "down");
  for (const fallen of down) {
    const away = costs(state.layout, fallen.place, () => 1);
    const nearest = best(bots, (o) => -(away.get(o.place) ?? Infinity));
    if (nearest === s) return fallen.place;
  }
  if (state.progress.installed >= total) return objective;
  const stock = unarmed(s) ? nearestStock(state, s) : undefined;
  if (stock) return stock;
  const parts = state.layout.places.flatMap((place) =>
    (state.floor[place] ?? []).filter((i) => isMissionItem(i.kind)).map(() => place),
  );
  const part = parts[bots.indexOf(s) % Math.max(1, parts.length)];
  if (part) return part;
  // Nothing to hunt yet: better weapons meanwhile.
  const idle = state.mission === "sample" && s.items.length < ENOUGH_ITEMS ? nearestStock(state, s) : undefined;
  return nearestPrey(state, s) ?? idle ?? objective;
}

const choosePerk = (s: Survivor): PerkId => (s.health <= HURT ? "health" : "dice");

/** Next place on the cheapest way, going around zombies when it is worth it. */
function nextPlace(state: State, from: PlaceId, to: PlaceId): PlaceId | undefined {
  const enter = (a: PlaceId, b: PlaceId): number =>
    1 +
    (isPassable(doorBetween(state.doors, a, b)) ? 0 : DOOR_COST) +
    zombiesAt(state, b).length * ZOMBIE_COST;
  // Measured from the destination, so each step is walked the other way round.
  const left = costs(state.layout, to, (a, b) => enter(b, a));
  return best(neighbors(state.layout, from), (next) => -(enter(from, next) + (left.get(next) ?? Infinity)));
}

function walkInput(state: State, s: Survivor, actions: Actions, goal: PlaceId): Input | null {
  if (s.place === goal) return null;
  const next = nextPlace(state, s.place, goal);
  if (actions.moves.some((m) => m.to === next && m.blocked === null) && next) return { type: "move", to: next };
  const door = actions.doors.find((d) => d.to === next && d.what === "open" && d.blocked === null);
  return door ? { type: "open", door: door.door } : null;
}

function drinkInput(s: Survivor, actions: Actions): Input | null {
  if (s.energy > 0) return null;
  const drink = actions.uses.find((u) => u.blocked === null && s.items.find((i) => i.id === u.item)?.kind === "energy");
  return drink ? { type: "use", item: drink.item } : null;
}

/** Shuts everybody in during the transmission. */
function closeInput(state: State, s: Survivor, actions: Actions): Input | null {
  const { objective } = MISSIONS.radio;
  if (!state.progress.broadcast || state.progress.escape || s.place !== objective) return null;
  if (standing(state).some((o) => o.place !== objective)) return null;
  const door = actions.doors.find((d) => d.what === "close" && d.blocked === null);
  return door ? { type: "close", door: door.door } : null;
}

export function chooseInput(state: State, ctx: Ctx, s: Survivor): Input | null {
  if (state.phase === "order") return state.order.waiting.includes(s.playerId) ? { type: "roll" } : null;
  if (state.determination)
    return state.determination.waiting.includes(s.playerId) ? { type: "perk", perk: choosePerk(s) } : null;
  const offer = state.offers.find((o) => o.toId === s.playerId);
  if (state.phase !== "survivors" || s.status !== "standing") return null;
  if (offer) return { type: "answer", offer: offer.id, accept: true };
  if (state.turn !== s.playerId) return null;
  if (s.pending?.type === "search") {
    const kept = best(s.pending.options, itemValue);
    return kept ? { type: "keep", item: kept.id } : null;
  }
  if (s.pending) {
    const worst = best(s.items, (i) => -itemValue(i));
    return worst ? { type: "drop", item: worst.id } : null;
  }
  const actions = buildActions(state, ctx, s);
  if (!actions) return null;

  const revive = actions.revives.find((r) => r.blocked === null);
  if (revive) return { type: "revive", targetId: revive.targetId };
  const part = actions.mission.find((m) => m.blocked === null);
  const search =
    !state.progress.escape &&
    actions.search.blocked === null &&
    (s.items.length < ENOUGH_ITEMS || (unarmed(s) && s.items.length <= INVENTORY_SLOTS));
  return (
    healInput(state, s, actions) ??
    attackInput(s, actions) ??
    trapInput(state, s, actions) ??
    (part ? { type: part.what, item: part.item } : null) ??
    (actions.research?.blocked === null ? { type: "research" } : null) ??
    (actions.depart?.blocked === null ? { type: "depart" } : null) ??
    (search ? { type: "search" } : null) ??
    walkInput(state, s, actions, goalOf(state, ctx.isBot, s)) ??
    closeInput(state, s, actions) ??
    drinkInput(s, actions) ?? { type: "end_turn" }
  );
}

/** Leaves a trap behind when zombies are near enough to walk into it. */
function trapInput(state: State, s: Survivor, actions: Actions): Input | null {
  const trap = actions.uses.find((u) => u.blocked === null && s.items.some((i) => i.id === u.item && isTrap(i.kind)));
  if (!trap) return null;
  const away = costs(state.layout, s.place, () => 1);
  return state.zombies.some((z) => (away.get(z.place) ?? Infinity) <= TRAP_RANGE) ? { type: "use", item: trap.item } : null;
}

/** How many cards just drawn are still to be shown on the TV: a house has one per room, one after the other. */
function cardsShowing(state: State): number {
  const rooms = state.log.length - 1 - state.log.findLastIndex((e) => e.type !== "zombie_card" || e.reason !== "house");
  if (rooms > 0) return rooms;
  return state.log.slice(-3).some((e) => e.type === "zombie_card" || e.type === "event" || e.type === "searched") ? 1 : 0;
}

export function decideBot(state: State, ctx: Ctx, botId: string): BotPlan<Input> | null {
  const survivor = survivorOf(state, botId);
  const input = survivor ? chooseInput(state, ctx, survivor) : null;
  if (!survivor || !input) return null;
  const key = `${botId}:${state.stepSeq}:${survivor.energy}:${JSON.stringify(input)}`;
  const reaction = between(DELAY.min, DELAY.max, rollOnce(state, key, ctx.random));
  return { input, key, delayMs: reaction + Math.max(cardsShowing(state) * CARD_SHOW_MS, state.diceUntil - ctx.now) };
}
