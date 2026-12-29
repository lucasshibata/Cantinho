/** Queries and changes of the state that every rule shares. Pure: the only time and luck come from `Ctx`. */
import {
  DEADLY_FALL,
  FINAL_MS,
  INVENTORY_SLOTS,
  isWeapon,
  LOG_SIZE,
  VEST_ABSORBS,
  WEAPONS,
  type ItemKind,
} from "./constants";
import { PLACES, type BuildingId, type Door, type PlaceId } from "./map";
import type { GameEvent, Item, Result, State, Survivor, Zombie } from "./types";

export interface Ctx {
  now: number;
  random(): number;
  configurerId: string | null;
  isConnected(playerId: string): boolean;
  isBot(playerId: string): boolean;
}

export function log(state: State, event: GameEvent): void {
  state.log.push({ ...event, seq: ++state.logSeq });
  while (state.log.length > LOG_SIZE) {
    if (state.phase === "horde" && (state.log[0]?.seq ?? 0) > state.stepLogStart) return;
    state.log.shift();
  }
}

export const rollDie = (ctx: Ctx): number => 1 + Math.floor(ctx.random() * 6);

export function pickOne<T>(ctx: Ctx, list: readonly T[]): T {
  const chosen = list[Math.floor(ctx.random() * list.length)];
  if (chosen === undefined) throw new Error("nothing to draw from");
  return chosen;
}

export function shuffled<T>(ctx: Ctx, list: readonly T[]): T[] {
  const left = [...list];
  const result: T[] = [];
  while (left.length > 0) result.push(...left.splice(Math.floor(ctx.random() * left.length), 1));
  return result;
}

export const survivorOf = (state: State, playerId: string): Survivor | undefined =>
  state.survivors.find((s) => s.playerId === playerId);

export const standing = (state: State): Survivor[] => state.survivors.filter((s) => s.status === "standing");

export const standingAt = (state: State, place: PlaceId): Survivor[] =>
  standing(state).filter((s) => s.place === place);

export const zombiesAt = (state: State, place: PlaceId): Zombie[] => state.zombies.filter((z) => z.place === place);

/** Null outdoors. */
export const buildingOf = (place: PlaceId): BuildingId | null => PLACES[place].building;

/** What is left to find in the building of the place, shared by its rooms. */
export function stockAt(state: State, place: PlaceId): readonly Item[] {
  const building = buildingOf(place);
  return building ? state.stock[building] : [];
}

/** `by`: the survivor the noise counts for. */
export function addNoise(state: State, place: PlaceId, amount: number, by?: Survivor): void {
  if (amount <= 0) return;
  state.noise[place] = (state.noise[place] ?? 0) + amount;
  if (by) {
    by.noise += amount;
    by.stats.noise += amount;
  }
}

export const maxCharges = (kind: ItemKind): number | null => {
  if (kind === "vest") return VEST_ABSORBS;
  return isWeapon(kind) ? WEAPONS[kind].charges : null;
};

export const newItem = (state: State, kind: ItemKind): Item => ({
  id: state.nextId++,
  kind,
  charges: maxCharges(kind),
});

export const itemOf = (survivor: Survivor, itemId: number): Item | undefined =>
  survivor.items.find((i) => i.id === itemId);

export function removeItem(survivor: Survivor, itemId: number): Item | undefined {
  const at = survivor.items.findIndex((i) => i.id === itemId);
  return at < 0 ? undefined : survivor.items.splice(at, 1)[0];
}

export function putOnFloor(state: State, place: PlaceId, ...items: Item[]): void {
  if (items.length > 0) (state.floor[place] ??= []).push(...items);
}

/** One item above the limit is allowed until the player says which one stays. */
export function receiveItem(survivor: Survivor, item: Item): void {
  survivor.items.push(item);
  if (survivor.items.length > INVENTORY_SLOTS) survivor.pending = { type: "overflow" };
}

export function keepFound(state: State, survivor: Survivor, itemId: number): void {
  const pending = survivor.pending;
  if (pending?.type !== "search") return;
  const [first, second] = pending.options;
  const [kept, other] = second.id === itemId ? [second, first] : [first, second];
  state.stock[pending.building].push(other);
  survivor.pending = null;
  receiveItem(survivor, kept);
}

export function dropItem(state: State, survivor: Survivor, itemId: number): void {
  const item = removeItem(survivor, itemId);
  if (!item) return;
  putOnFloor(state, survivor.place, item);
  if (survivor.items.length <= INVENTORY_SLOTS && survivor.pending?.type === "overflow") survivor.pending = null;
  log(state, { type: "dropped", playerId: survivor.playerId, item: item.kind, place: survivor.place });
}

/** For who can't choose anymore: keeps the first option found and lets go of the newest item. */
export function resolvePending(state: State, survivor: Survivor): void {
  if (survivor.pending?.type === "search") keepFound(state, survivor, survivor.pending.options[0].id);
  const newest = survivor.items.at(-1);
  if (survivor.pending?.type === "overflow" && newest) dropItem(state, survivor, newest.id);
}

/** Takes the damage, vest first. Who calls logs what happened and then calls `fallIfEmpty`. */
export function hurt(survivor: Survivor, amount: number): { absorbed: number; lost: number } {
  let left = amount;
  for (const vest of survivor.items.filter((i) => i.kind === "vest")) {
    const soaked = Math.min(left, vest.charges ?? 0);
    vest.charges = (vest.charges ?? 0) - soaked;
    left -= soaked;
    if (vest.charges === 0) removeItem(survivor, vest.id);
  }
  const lost = Math.min(left, survivor.health);
  survivor.health -= lost;
  survivor.stats.damageTaken += lost;
  return { absorbed: amount - left, lost };
}

function die(state: State, survivor: Survivor): void {
  if (survivor.pending?.type === "search") state.stock[survivor.pending.building].push(...survivor.pending.options);
  survivor.pending = null;
  survivor.status = "dead";
  survivor.health = 0;
  survivor.downRound = null;
  survivor.ready = false;
  putOnFloor(state, survivor.place, ...survivor.items.splice(0));
  log(state, { type: "died", playerId: survivor.playerId });
}

export function fallIfEmpty(state: State, survivor: Survivor): void {
  if (survivor.status !== "standing" || survivor.health > 0) return;
  survivor.falls++;
  if (survivor.falls >= DEADLY_FALL) return die(state, survivor);
  resolvePending(state, survivor);
  survivor.status = "down";
  survivor.downRound = state.round;
  survivor.ready = false;
  log(state, { type: "fell", playerId: survivor.playerId });
}

/** End of a round: who fell in the round before and wasn't revived dies. */
export function killDowned(state: State): void {
  for (const s of state.survivors) {
    if (s.status === "down" && s.downRound !== null && state.round > s.downRound) die(state, s);
  }
}

export function wake(state: State, zombies: Zombie[]): void {
  const asleep = zombies.filter((z) => z.dormant);
  for (const z of asleep) z.dormant = false;
  for (const place of new Set(asleep.map((z) => z.place))) log(state, { type: "woke", place });
}

/** A door opened or broken wakes the whole building. */
export const wakeBuilding = (state: State, door: Door): void =>
  wake(state, state.zombies.filter((z) => {
    const building = buildingOf(z.place);
    return building !== null && (building === buildingOf(door.a) || building === buildingOf(door.b));
  }));

/** Cancels an offer, giving the energy back. */
export function refuseOffer(state: State, offerId: number): void {
  const at = state.offers.findIndex((o) => o.id === offerId);
  const [offer] = at < 0 ? [] : state.offers.splice(at, 1);
  if (!offer) return;
  const giver = survivorOf(state, offer.fromId);
  if (giver) giver.energy++;
  log(state, { type: "refused", playerId: offer.fromId, toId: offer.toId });
}

/** Offers die when the item is gone or the two are no longer standing together. */
export function sweepOffers(state: State): void {
  for (const offer of [...state.offers]) {
    const from = survivorOf(state, offer.fromId);
    const to = survivorOf(state, offer.toId);
    const holds =
      from?.status === "standing" &&
      to?.status === "standing" &&
      from.place === to.place &&
      itemOf(from, offer.itemId) !== undefined;
    if (!holds) refuseOffer(state, offer.id);
  }
}

export function finish(state: State, ctx: Ctx, result: Result): void {
  if (state.phase === "final") return;
  state.phase = "final";
  state.result = result;
  state.hordeStep = null;
  state.offers = [];
  state.endsAt = ctx.now + FINAL_MS;
  state.stepSeq++;
  log(state, { type: "over", result });
}

/** Nobody standing: the match is lost at once. */
export function checkDefeat(state: State, ctx: Ctx): boolean {
  if (state.phase === "setup" || state.phase === "final" || standing(state).length > 0) return false;
  finish(state, ctx, "all_down");
  return true;
}
