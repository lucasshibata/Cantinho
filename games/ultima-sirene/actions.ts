/**
 * The actions of the survivors. Each `...Error` says why something can't be done now (null = can):
 * the same function refuses the input here and blocks the button in `options.ts`.
 */
import { attack, molotov } from "./combat";
import {
  ABILITY,
  ACTION_COST,
  ACTION_NOISE,
  ALARM,
  BANDAGE_HEAL,
  CLOSED_DOOR_HP,
  ENERGY_DRINK,
  ESCAPE_COST,
  FIST_ID,
  INVENTORY_SLOTS,
  isMissionItem,
  isWeapon,
  MEDKIT_HEAL,
  MOLOTOV,
  REINFORCED_DOOR_HP,
  REVIVED_HEALTH,
  WEAPONS,
  type WeaponKind,
} from "./constants";
import { costs, doorBetween, isPassable, isSearchable, MISSIONS, neighbors, RADIO_PLACE, walkDistances, type DoorId, type PlaceId } from "./map";
import type { Input, Item, State, Survivor } from "./types";
import {
  addNoise,
  dropItem,
  discardItem,
  drawItem,
  itemOf,
  keepFound,
  log,
  maxCharges,
  receiveItem,
  refuseOffer,
  removeItem,
  reveal,
  standingAt,
  survivorOf,
  zombiesAt,
  type Ctx,
} from "./world";

const isWeaponItem = (item: Item): item is Item & { kind: WeaponKind } => isWeapon(item.kind);

/** The bare hands, as a weapon that is never in the inventory. */
const FIST: Item & { kind: WeaponKind } = { id: FIST_ID, kind: "fist", charges: null };

/** Bare hands are for who has nothing to hit a zombie in the same place with. */
export const canPunch = (s: Survivor): boolean =>
  !s.items.some((i) => isWeapon(i.kind) && WEAPONS[i.kind].minRange === 0 && i.charges !== 0);

const weaponOf = (s: Survivor, id: number): Item | undefined =>
  id === FIST_ID && canPunch(s) ? { ...FIST } : itemOf(s, id);

/** What the survivor can attack with. */
export const weaponsOf = (s: Survivor): Item[] => [
  ...s.items.filter((i) => isWeapon(i.kind)),
  ...(canPunch(s) ? [{ ...FIST }] : []),
];

const NOT_NOW = "Não dá para fazer isso agora";
const NOT_YOUR_TURN = "Espere a sua vez";
const NO_ITEM = "Você não tem esse item";

/* Common */

/** Standing, in the phase of the survivors. */
export function presenceError(state: State, s: Survivor): string | null {
  if (state.phase !== "survivors") return NOT_NOW;
  if (s.status === "down") return "Você está caído";
  if (s.status === "dead") return "Seu sobrevivente morreu";
  return null;
}

function actorError(state: State, s: Survivor): string | null {
  const error = presenceError(state, s);
  if (error) return error;
  if (state.turn !== s.playerId) return NOT_YOUR_TURN;
  if (s.pending) return "Escolha um item primeiro";
  return null;
}

const energyError = (s: Survivor, cost: number): string | null => (s.energy < cost ? "Falta energia" : null);

const hasZombies = (state: State, place: PlaceId): boolean => zombiesAt(state, place).length > 0;

/* Move and doors */

/** Dara moves for free once per round; getting away from zombies still costs. */
export const moveCost = (state: State, s: Survivor): number =>
  (s.character === "dara" && !s.movedFree ? 0 : ACTION_COST.move) + (hasZombies(state, s.place) ? ESCAPE_COST : 0);

export function moveError(state: State, s: Survivor, to: PlaceId): string | null {
  const error = actorError(state, s);
  if (error) return error;
  if (!neighbors(state.layout, s.place).includes(to)) return "Esse local não é vizinho";
  if (!isPassable(doorBetween(state.doors, s.place, to))) return "Porta fechada";
  return energyError(s, moveCost(state, s));
}

export type DoorAction = "open" | "close" | "reinforce";

export const openNoise = (s: Survivor): number =>
  s.items.some((i) => i.kind === "crowbar") ? 0 : ACTION_NOISE.open;

export function doorError(state: State, s: Survivor, id: DoorId, what: DoorAction): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const door = state.doors.find((d) => d.id === id);
  if (!door || (door.a !== s.place && door.b !== s.place)) return "Essa porta não fica aqui";
  if (door.state === "destroyed") return "A porta foi destruída";
  if (what === "open" && door.state === "open") return "A porta já está aberta";
  if (what === "close") {
    if (door.state !== "open") return "A porta já está fechada";
    if (hasZombies(state, door.a) || hasZombies(state, door.b)) return "Há zumbis junto à porta";
  }
  if (what === "reinforce") {
    if (door.state !== "closed") return "Só dá para reforçar uma porta fechada";
    if (!s.items.some((i) => i.kind === "planks")) return "Você precisa de Tábuas";
  }
  return energyError(s, ACTION_COST[what]);
}

/** Planks to be spent: a half used one first. */
const planksOf = (s: Survivor): Item | undefined =>
  s.items.find((i) => i.kind === "planks" && i.charges !== null) ?? s.items.find((i) => i.kind === "planks");

/** Tonho gets two doors out of each card of planks. */
function spendPlanks(state: State, s: Survivor): void {
  const planks = planksOf(s);
  if (!planks) return;
  if (s.character === "tonho" && planks.charges === null) planks.charges = ABILITY.planksUses - 1;
  else discardItem(state, s, planks.id);
}

function doorAction(state: State, ctx: Ctx, s: Survivor, id: DoorId, what: DoorAction): void {
  const door = state.doors.find((d) => d.id === id);
  if (!door) return;
  s.energy -= ACTION_COST[what];
  if (what === "open") {
    const noise = openNoise(s);
    door.state = "open";
    door.hp = Math.min(door.hp, CLOSED_DOOR_HP);
    addNoise(state, s.place, noise, s);
  } else if (what === "close") {
    door.state = "closed";
  } else {
    spendPlanks(state, s);
    door.state = "reinforced";
    door.hp = REINFORCED_DOOR_HP;
    addNoise(state, s.place, ACTION_NOISE.reinforce, s);
  }
  const done = { open: "opened", close: "closed", reinforce: "reinforced" } as const;
  log(state, { type: "door", playerId: s.playerId, door: id, what: done[what] });
  if (what === "open") for (const side of [door.a, door.b]) reveal(state, ctx, s.playerId, side);
}

/* Search */

/** Lúcia searches without a sound. */
export const searchNoise = (s: Survivor): number => (s.character === "lucia" ? 0 : ACTION_NOISE.search);

export function searchError(state: State, s: Survivor): string | null {
  const error = actorError(state, s);
  if (error) return error;
  if (!isSearchable(state.layout, s.place)) return "Não há o que vasculhar aqui";
  if (s.searched.includes(s.place)) return "Você já vasculhou este lugar";
  if (hasZombies(state, s.place)) return "Há zumbis aqui";
  if (state.itemDeck.length + state.itemDiscard.length === 0) return "O monte de itens acabou";
  return energyError(s, ACTION_COST.search);
}

function search(state: State, ctx: Ctx, s: Survivor): void {
  s.energy -= ACTION_COST.search;
  s.searched.push(s.place);
  addNoise(state, s.place, searchNoise(s), s);
  const first = drawItem(state, ctx);
  if (!first) return;
  const second = s.items.some((i) => i.kind === "flashlight") ? drawItem(state, ctx) : undefined;
  const found = second ? [first, second] : [first];
  log(state, { type: "searched", playerId: s.playerId, place: s.place, items: found.map((i) => i.kind) });
  if (second) s.pending = { type: "search", options: [first, second] };
  else receiveItem(s, first);
}

/* Attack and use */

/** Places within the range of the weapon that have zombies, in the order of the map. */
export function attackPlaces(state: State, s: Survivor, weapon: Item): PlaceId[] {
  if (!isWeapon(weapon.kind)) return [];
  const { minRange, range } = WEAPONS[weapon.kind];
  const distances = walkDistances(state.layout, state.doors, s.place);
  return state.layout.places.filter((place) => {
    const distance = distances.get(place);
    return distance !== undefined && distance >= minRange && distance <= range && hasZombies(state, place);
  });
}

export function attackError(state: State, s: Survivor, itemId: number): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const weapon = weaponOf(s, itemId);
  if (!weapon || !isWeapon(weapon.kind)) return "Você não tem essa arma";
  if (weapon.charges === 0) return "Sem cargas";
  if (attackPlaces(state, s, weapon).length === 0) return "Nenhum zumbi ao alcance";
  return energyError(s, ACTION_COST.attack);
}

const HEALING: Partial<Record<Item["kind"], number>> = { bandage: BANDAGE_HEAL, medkit: MEDKIT_HEAL };

const healAmount = (s: Survivor, heal: number): number => heal + (s.character === "iris" ? ABILITY.extraHeal : 0);

export const healTargets = (state: State, s: Survivor): string[] =>
  standingAt(state, s.place)
    .filter((o) => o.health < o.maxHealth)
    .map((o) => o.playerId);

export function reloadable(s: Survivor, kind: Item["kind"]): number[] {
  const fits = (i: Item): boolean =>
    kind === "fuel" ? i.kind === "chainsaw" : kind === "ammo" && isWeapon(i.kind) && WEAPONS[i.kind].range > 0;
  return s.items.filter((i) => fits(i) && i.charges !== maxCharges(i.kind)).map((i) => i.id);
}

/** Where the molotov and the alarm clock can go. */
export function throwPlaces(state: State, s: Survivor, kind: Item["kind"]): PlaceId[] {
  const range = kind === "molotov" ? MOLOTOV.range : kind === "alarm" ? ALARM.range : -1;
  const distances = walkDistances(state.layout, state.doors, s.place);
  return state.layout.places.filter((place) => (distances.get(place) ?? Infinity) <= range);
}

export const isUsable = (kind: Item["kind"]): boolean =>
  ["bandage", "medkit", "energy", "ammo", "fuel", "molotov", "alarm"].includes(kind);

export const useCost = (kind: Item["kind"]): number => (kind === "energy" ? 0 : ACTION_COST.use);

export function useError(state: State, s: Survivor, itemId: number): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const item = itemOf(s, itemId);
  if (!item) return NO_ITEM;
  if (!isUsable(item.kind)) return "Esse item não se usa assim";
  if (HEALING[item.kind] !== undefined && healTargets(state, s).length === 0) return "Ninguém ferido aqui";
  if ((item.kind === "ammo" || item.kind === "fuel") && reloadable(s, item.kind).length === 0)
    return "Nada para recarregar";
  return energyError(s, useCost(item.kind));
}

function use(state: State, ctx: Ctx, s: Survivor, input: Extract<Input, { type: "use" }>): string | null {
  const error = useError(state, s, input.item);
  if (error) return error;
  const item = itemOf(s, input.item);
  if (!item) return NO_ITEM;
  const heal = HEALING[item.kind];
  if (heal !== undefined) {
    const target = survivorOf(state, input.targetId ?? "");
    if (!target || !healTargets(state, s).includes(target.playerId)) return "Não dá para curar essa pessoa";
    const amount = Math.min(healAmount(s, heal), target.maxHealth - target.health);
    s.energy -= useCost(item.kind);
    discardItem(state, s, item.id);
    target.health += amount;
    log(state, { type: "healed", playerId: s.playerId, targetId: target.playerId, amount });
  } else if (item.kind === "molotov" || item.kind === "alarm") {
    const place = input.place;
    if (!place || !throwPlaces(state, s, item.kind).includes(place)) return "Longe demais";
    s.energy -= useCost(item.kind);
    if (item.kind === "molotov") molotov(state, s, item, place);
    else {
      discardItem(state, s, item.id);
      addNoise(state, place, ALARM.noise);
      log(state, { type: "alarm", playerId: s.playerId, place });
    }
  } else {
    if (item.kind !== "energy") {
      const weapon = itemOf(s, input.weapon ?? -1);
      if (!weapon || !reloadable(s, item.kind).includes(weapon.id)) return "Essa arma não pode ser recarregada";
      weapon.charges = maxCharges(weapon.kind);
    }
    s.energy += (item.kind === "energy" ? ENERGY_DRINK : 0) - useCost(item.kind);
    discardItem(state, s, item.id);
    log(state, { type: "used", playerId: s.playerId, item: item.kind });
  }
  return null;
}

/* Items: give, floor, drop */

export function giveError(state: State, s: Survivor): string | null {
  const error = actorError(state, s);
  if (error) return error;
  if (state.offers.some((o) => o.fromId === s.playerId)) return "Espere a resposta da sua oferta";
  if (s.items.length === 0) return "Você não tem itens";
  if (standingAt(state, s.place).length < 2) return "Ninguém aqui para receber";
  return energyError(s, ACTION_COST.give);
}

export function receiverError(state: State, ctx: Ctx, s: Survivor, toId: string): string | null {
  const to = survivorOf(state, toId);
  if (!to || to === s || to.status !== "standing" || to.place !== s.place) return "Essa pessoa não está aqui";
  if (!ctx.isConnected(toId)) return "Está desconectado";
  if (to.pending) return "Está escolhendo um item";
  if (to.items.length >= INVENTORY_SLOTS) return "Mochila cheia";
  return null;
}

function answer(state: State, s: Survivor, offerId: number, accept: boolean): string | null {
  const error = presenceError(state, s);
  if (error) return error;
  const offer = state.offers.find((o) => o.id === offerId);
  // Who offered can only take it back.
  if (offer?.fromId === s.playerId && !accept) {
    refuseOffer(state, offer.id);
    return null;
  }
  if (s.pending) return "Escolha um item primeiro";
  if (!offer || offer.toId !== s.playerId) return "Essa oferta não vale mais";
  const giver = survivorOf(state, offer.fromId);
  const valid =
    giver?.status === "standing" &&
    giver.place === s.place &&
    itemOf(giver, offer.itemId) !== undefined &&
    s.items.length < INVENTORY_SLOTS;
  if (!accept || !valid) {
    refuseOffer(state, offer.id);
    return null;
  }
  state.offers.splice(state.offers.indexOf(offer), 1);
  const item = removeItem(giver, offer.itemId);
  if (!item) return null;
  receiveItem(s, item);
  log(state, { type: "gave", playerId: giver.playerId, toId: s.playerId, item: item.kind });
  return null;
}

const onFloor = (state: State, s: Survivor, itemId: number): Item | undefined =>
  state.floor[s.place]?.find((i) => i.id === itemId);

function takeFromFloor(state: State, s: Survivor, item: Item): void {
  const floor = state.floor[s.place] ?? [];
  floor.splice(floor.indexOf(item), 1);
  if (floor.length === 0) Reflect.deleteProperty(state.floor, s.place);
  receiveItem(s, item);
}

export function pickupError(state: State, s: Survivor, itemId: number): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const item = onFloor(state, s, itemId);
  if (!item) return "Esse item não está mais aqui";
  if (isMissionItem(item.kind)) return "É um item de missão";
  return energyError(s, ACTION_COST.pickup);
}

export function takeError(state: State, s: Survivor, itemId: number): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const item = onFloor(state, s, itemId);
  if (!item || !isMissionItem(item.kind)) return "Esse item não está mais aqui";
  if (hasZombies(state, s.place)) return "Há zumbis aqui";
  return energyError(s, ACTION_COST.mission);
}

export function installError(state: State, s: Survivor, itemId: number): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const item = itemOf(s, itemId);
  if (!item || !isMissionItem(item.kind)) return NO_ITEM;
  if (s.place !== RADIO_PLACE) return "Instale no Estúdio da Rádio";
  if (hasZombies(state, s.place)) return "Há zumbis aqui";
  return energyError(s, ACTION_COST.mission);
}

function install(state: State, s: Survivor, itemId: number): void {
  const item = removeItem(s, itemId);
  if (!item) return;
  s.energy -= ACTION_COST.mission;
  state.progress.installed++;
  log(state, { type: "mission_item", playerId: s.playerId, what: "installed", item: item.kind, place: s.place });
  if (state.progress.installed === MISSIONS[state.mission].items.length) {
    state.progress.broadcast = { from: state.round + 1, held: 0 };
    log(state, { type: "broadcast", what: "started" });
  }
}

export function dropError(state: State, s: Survivor, itemId: number): string | null {
  const error = presenceError(state, s);
  if (error) return error;
  if (state.turn !== s.playerId) return NOT_YOUR_TURN;
  if (s.pending?.type === "search") return "Escolha um item primeiro";
  return itemOf(s, itemId) ? null : NO_ITEM;
}

/* Others */

export const reviveCost = (s: Survivor): number =>
  ACTION_COST.revive - (s.character === "iris" ? ABILITY.reviveDiscount : 0);

export function reviveError(state: State, s: Survivor, targetId: string): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const target = survivorOf(state, targetId);
  if (!target || target.status !== "down") return "Essa pessoa não está caída";
  if (target.place !== s.place) return "Essa pessoa não está aqui";
  return energyError(s, reviveCost(s));
}

export function shoutError(state: State, s: Survivor): string | null {
  return actorError(state, s) ?? energyError(s, ACTION_COST.shout);
}

/** Where the noise of Caíque can go: doors don't matter. */
export function decoyPlaces(state: State, s: Survivor): PlaceId[] {
  const steps = costs(state.layout, s.place, () => 1);
  return state.layout.places.filter((place) => (steps.get(place) ?? Infinity) <= ABILITY.decoy.range);
}

export function decoyError(state: State, s: Survivor): string | null {
  const error = actorError(state, s);
  if (error) return error;
  if (s.character !== "caique") return "Só o Caíque sabe fazer isso";
  return s.decoyed ? "Você já usou nesta rodada" : null;
}

/** Applies an action of a survivor. Returns why not, having changed nothing. */
export function act(state: State, ctx: Ctx, s: Survivor, input: Input): string | null {
  switch (input.type) {
    case "move": {
      const error = moveError(state, s, input.to);
      if (error) return error;
      s.energy -= moveCost(state, s);
      if (s.character === "dara") s.movedFree = true;
      log(state, { type: "moved", playerId: s.playerId, from: s.place, to: input.to });
      s.place = input.to;
      // A door destroyed by zombies lets somebody into a house nobody opened.
      reveal(state, ctx, s.playerId, input.to);
      return null;
    }
    case "open":
    case "close":
    case "reinforce": {
      const error = doorError(state, s, input.door, input.type);
      if (!error) doorAction(state, ctx, s, input.door, input.type);
      return error;
    }
    case "search": {
      const error = searchError(state, s);
      if (!error) search(state, ctx, s);
      return error;
    }
    case "keep": {
      const error = presenceError(state, s);
      if (error) return error;
      if (s.pending?.type !== "search" || !s.pending.options.some((i) => i.id === input.item))
        return "Não há o que escolher";
      keepFound(state, s, input.item);
      return null;
    }
    case "attack": {
      const error = attackError(state, s, input.item);
      if (error) return error;
      const weapon = weaponOf(s, input.item);
      if (!weapon || !isWeaponItem(weapon)) return "Você não tem essa arma";
      if (!attackPlaces(state, s, weapon).includes(input.place)) return "Fora do alcance";
      if (!zombiesAt(state, input.place).some((z) => z.id === input.target)) return "Esse zumbi não está mais lá";
      s.energy -= ACTION_COST.attack;
      attack(state, ctx, s, weapon, input.place, input.target);
      return null;
    }
    case "use":
      return use(state, ctx, s, input);
    case "give": {
      const item = itemOf(s, input.item);
      const error = giveError(state, s) ?? (item ? null : NO_ITEM) ?? receiverError(state, ctx, s, input.toId);
      if (error) return error;
      s.energy -= ACTION_COST.give;
      state.offers.push({ id: state.nextId++, fromId: s.playerId, toId: input.toId, itemId: input.item });
      return null;
    }
    case "answer":
      return answer(state, s, input.offer, input.accept);
    case "pickup": {
      const error = pickupError(state, s, input.item);
      const item = onFloor(state, s, input.item);
      if (error || !item) return error;
      s.energy -= ACTION_COST.pickup;
      takeFromFloor(state, s, item);
      log(state, { type: "picked", playerId: s.playerId, item: item.kind });
      return null;
    }
    case "take": {
      const error = takeError(state, s, input.item);
      const item = onFloor(state, s, input.item);
      if (error || !item) return error;
      s.energy -= ACTION_COST.mission;
      takeFromFloor(state, s, item);
      log(state, { type: "mission_item", playerId: s.playerId, what: "took", item: item.kind, place: s.place });
      return null;
    }
    case "install": {
      const error = installError(state, s, input.item);
      if (!error) install(state, s, input.item);
      return error;
    }
    case "drop": {
      const error = dropError(state, s, input.item);
      if (!error) dropItem(state, s, input.item);
      return error;
    }
    case "revive": {
      const error = reviveError(state, s, input.targetId);
      const target = survivorOf(state, input.targetId);
      if (error || !target) return error;
      s.energy -= reviveCost(s);
      s.stats.revives++;
      target.status = "standing";
      target.health = REVIVED_HEALTH;
      target.downRound = null;
      log(state, { type: "revived", playerId: s.playerId, targetId: target.playerId });
      return null;
    }
    case "shout": {
      const error = shoutError(state, s);
      if (error) return error;
      s.energy -= ACTION_COST.shout;
      addNoise(state, s.place, ACTION_NOISE.shout, s);
      log(state, { type: "shouted", playerId: s.playerId, place: s.place });
      return null;
    }
    case "decoy": {
      const error = decoyError(state, s);
      if (error) return error;
      if (!decoyPlaces(state, s).includes(input.place)) return "Longe demais";
      s.decoyed = true;
      // Not counted as noise of Caíque, so the zombies don't bite them first for it.
      addNoise(state, input.place, ABILITY.decoy.noise);
      log(state, { type: "decoy", playerId: s.playerId, place: input.place });
      return null;
    }
    case "end_turn": {
      const error = actorError(state, s);
      if (!error) s.done = true;
      return error;
    }
    case "mission":
    case "character":
    case "start":
    case "roll":
      return "A partida já começou";
  }
}
