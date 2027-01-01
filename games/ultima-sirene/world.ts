/** Queries and changes of the state that every rule shares. Pure: the only time and luck come from `Ctx`. */
import {
  dangerOf,
  DEADLY_FALL,
  FINAL_MS,
  energyAt,
  EVENT_IDS,
  INVENTORY_SLOTS,
  isMissionItem,
  isWeapon,
  ITEM_DECK,
  LOG_SIZE,
  MAX_ZOMBIES,
  VEST_ABSORBS,
  WEAPONS,
  ZOMBIE_CARDS,
  ZOMBIES,
  type EventId,
  type Group,
  type ItemKind,
  type ZombieCardId,
  type ZombieKind,
} from "./constants";
import { placeOf, roomsOf, type BuildingId, type PlaceId } from "./map";
import type { GameEvent, Item, Result, State, Survivor, Trap, Zombie } from "./types";

export interface Ctx {
  now: number;
  random(): number;
  configurerId: string | null;
  isConnected(playerId: string): boolean;
  isBot(playerId: string): boolean;
}

/** Can answer: connected, or with somebody connected playing for them. */
export const isHere = (state: State, ctx: Ctx, playerId: string): boolean => {
  const by = state.controls[playerId];
  return ctx.isConnected(playerId) || (by !== undefined && ctx.isConnected(by));
};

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

export const trapAt = (state: State, place: PlaceId): Trap | undefined => state.traps.find((t) => t.place === place);

/** Null outdoors. */
export const buildingOf = (place: PlaceId): BuildingId | null => placeOf(place).building;

export const hasEvent = (state: State, id: EventId): boolean => state.event?.id === id;

/** The noise of an action, less with the rain. */
export const muffled = (state: State, amount: number): number =>
  hasEvent(state, "rain") ? Math.max(0, amount - 1) : amount;

/** Actions of a whole turn: the danger and the determination. */
export const roundEnergy = (s: Survivor): number => energyAt(dangerOf(s.level)) + (s.perk === "energy" ? 1 : 0);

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

/* The pile of items */

const deckKinds = (): ItemKind[] =>
  (Object.entries(ITEM_DECK) as [ItemKind, number][]).flatMap(([kind, count]) => Array<ItemKind>(count).fill(kind));

const shuffledItems = (state: State, ctx: Ctx, kinds: readonly ItemKind[]): Item[] =>
  shuffled(ctx, kinds).map((kind) => newItem(state, kind));

export const newItemDeck = (state: State, ctx: Ctx): Item[] => shuffledItems(state, ctx, deckKinds());

/** The top of the pile; when it ends, what was used up is shuffled into new items. */
export function drawItem(state: State, ctx: Ctx): Item | undefined {
  if (state.itemDeck.length === 0) state.itemDeck = shuffledItems(state, ctx, state.itemDiscard.splice(0));
  return state.itemDeck.shift();
}

/** What a search left to be chosen goes back under the pile. */
export function returnFound(state: State, survivor: Survivor): void {
  if (survivor.pending?.type === "search") state.itemDeck.push(...survivor.pending.options);
}

/* The pile of zombies and the houses */

export const newZombie = (state: State, kind: ZombieKind, place: PlaceId): Zombie => ({
  id: state.nextId++,
  kind,
  place,
  health: ZOMBIES[kind].health,
});

/** One of each copy; the colossus is never shuffled in. */
export const newZombieDeck = (ctx: Ctx): ZombieCardId[] =>
  shuffled(
    ctx,
    (Object.keys(ZOMBIE_CARDS) as ZombieCardId[]).flatMap((id) => Array<ZombieCardId>(ZOMBIE_CARDS[id].copies).fill(id)),
  );

/** The top of the pile, which goes to the discard; an empty pile is the discard shuffled again. */
export function drawZombieCard(state: State, ctx: Ctx): ZombieCardId {
  if (state.zombieDeck.length === 0) state.zombieDeck = shuffled(ctx, state.zombieDiscard.splice(0));
  const card = state.zombieDeck.shift();
  if (card === undefined) throw new Error("no zombie cards");
  state.zombieDiscard.push(card);
  return card;
}

export const newEventDeck = (ctx: Ctx): EventId[] => shuffled(ctx, EVENT_IDS);

/** The next event, shuffling the discard when the pile is over. It stays on the top. */
export function nextEvent(state: State, ctx: Ctx): EventId | undefined {
  if (state.eventDeck.length === 0) state.eventDeck = shuffled(ctx, state.eventDiscard.splice(0));
  return state.eventDeck[0];
}

/** Takes the first item of a kind from the pile, or else from what was used up. */
export function takeOfKind(state: State, kind: ItemKind): Item | undefined {
  const at = state.itemDeck.findIndex((i) => i.kind === kind);
  if (at >= 0) return state.itemDeck.splice(at, 1)[0];
  const used = state.itemDiscard.indexOf(kind);
  if (used < 0) return undefined;
  state.itemDiscard.splice(used, 1);
  return newItem(state, kind);
}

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

/** A drawn card: its zombies for the danger of the horde come in, and everybody is told. */
export function playCard(
  state: State,
  card: ZombieCardId,
  reason: "house" | "arrival",
  playerId: string | null,
  place: PlaceId,
): void {
  const danger = hordeDanger(state);
  const zombies = enter(state, place, ZOMBIE_CARDS[card].groups[danger - 1] ?? {});
  log(state, { type: "zombie_card", reason, playerId, place, card, danger, zombies });
}

/**
 * The first time somebody opens or enters a house, a card for each room says who is inside: first the
 * room of the door, then the others. Nothing outdoors.
 */
export function reveal(state: State, ctx: Ctx, playerId: string, place: PlaceId): void {
  const building: BuildingId | null = buildingOf(place);
  const at = building ? state.unexplored.indexOf(building) : -1;
  if (!building || at < 0) return;
  state.unexplored.splice(at, 1);
  const others = roomsOf(state.layout, building).filter((room) => room !== place);
  for (const room of [place, ...others]) playCard(state, drawZombieCard(state, ctx), "house", playerId, room);
}

export const itemOf = (survivor: Survivor, itemId: number): Item | undefined =>
  survivor.items.find((i) => i.id === itemId);

export function removeItem(survivor: Survivor, itemId: number): Item | undefined {
  const at = survivor.items.findIndex((i) => i.id === itemId);
  return at < 0 ? undefined : survivor.items.splice(at, 1)[0];
}

/** Used up: the card goes to the discard of the items (mission items are never cards). */
export function discardItem(state: State, survivor: Survivor, itemId: number): void {
  const item = removeItem(survivor, itemId);
  if (item && !isMissionItem(item.kind)) state.itemDiscard.push(item.kind);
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
  state.itemDeck.push(other);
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
export function hurt(state: State, survivor: Survivor, amount: number): { absorbed: number; lost: number } {
  let left = amount;
  for (const vest of survivor.items.filter((i) => i.kind === "vest")) {
    const soaked = Math.min(left, vest.charges ?? 0);
    vest.charges = (vest.charges ?? 0) - soaked;
    left -= soaked;
    if (vest.charges === 0) discardItem(state, survivor, vest.id);
  }
  const lost = Math.min(left, survivor.health);
  survivor.health -= lost;
  survivor.stats.damageTaken += lost;
  return { absorbed: amount - left, lost };
}

function die(state: State, survivor: Survivor): void {
  returnFound(state, survivor);
  survivor.pending = null;
  survivor.status = "dead";
  survivor.health = 0;
  survivor.downRound = null;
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
  log(state, { type: "fell", playerId: survivor.playerId });
}

/** End of a round: who fell in the round before and wasn't revived dies. */
export function killDowned(state: State): void {
  for (const s of state.survivors) {
    if (s.status === "down" && s.downRound !== null && state.round > s.downRound) die(state, s);
  }
}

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
  state.turn = null;
  state.offers = [];
  state.determination = null;
  state.endsAt = ctx.now + FINAL_MS;
  state.stepSeq++;
  log(state, { type: "over", result });
}

/** Mission accomplished and everybody standing at the gate: the match is won at once. */
export function checkEscape(state: State, ctx: Ctx): boolean {
  const left = standing(state);
  if (!state.progress.escape || left.length === 0 || left.some((s) => s.place !== state.gate)) return false;
  finish(state, ctx, "won");
  return true;
}

/** A new danger gives its extra actions at once. */
export function gainLevels(state: State, survivor: Survivor, amount: number): void {
  const before = dangerOf(survivor.level);
  survivor.level += amount;
  const danger = dangerOf(survivor.level);
  if (danger === before) return;
  survivor.energy += energyAt(danger) - energyAt(before);
  log(state, { type: "leveled", playerId: survivor.playerId, level: survivor.level, danger });
}

/** The highest danger among who is alive. */
export const hordeDanger = (state: State): number =>
  Math.max(1, ...state.survivors.filter((s) => s.status !== "dead").map((s) => dangerOf(s.level)));

/** Mission "bus": half of the group, rounded up. */
export const crewNeeded = (state: State): number => Math.ceil(state.crew / 2);

const tooFew = (state: State): boolean =>
  state.mission === "bus" && state.survivors.filter((s) => s.status !== "dead").length < crewNeeded(state);

/** Nobody standing, or not enough people left for the bus: the match is lost at once. */
export function checkDefeat(state: State, ctx: Ctx): boolean {
  if (state.phase === "setup" || state.phase === "final") return false;
  const nobody = standing(state).length === 0;
  if (!nobody && !tooFew(state)) return false;
  finish(state, ctx, nobody ? "all_down" : "too_few");
  return true;
}
