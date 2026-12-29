/**
 * The actions of the survivors. Each `...Error` says why something can't be done now (null = can):
 * the same function refuses the input here and blocks the button in `options.ts`.
 */
import { attack, molotov } from "./combat";
import {
  ACTION_COST,
  ACTION_NOISE,
  ALARM,
  BANDAGE_HEAL,
  CLOSED_DOOR_HP,
  ENERGY_DRINK,
  ESCAPE_COST,
  INVENTORY_SLOTS,
  isMissionItem,
  isWeapon,
  MEDKIT_HEAL,
  MOLOTOV,
  OFFER_MS,
  REINFORCED_DOOR_HP,
  REVIVED_HEALTH,
  WEAPONS,
  type WeaponKind,
} from "./constants";
import { doorBetween, isPassable, MISSIONS, neighbors, RADIO_PLACE, walkDistances, type DoorId, type PlaceId } from "./map";
import type { Input, Item, State, Survivor } from "./types";
import {
  addNoise,
  dropItem,
  buildingOf,
  itemOf,
  keepFound,
  log,
  maxCharges,
  receiveItem,
  refuseOffer,
  removeItem,
  standingAt,
  stockAt,
  survivorOf,
  wakeBuilding,
  zombiesAt,
  type Ctx,
} from "./world";

const isWeaponItem = (item: Item): item is Item & { kind: WeaponKind } => isWeapon(item.kind);

const NOT_NOW = "Não dá para fazer isso agora";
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
  if (s.ready) return "Desmarque Pronto antes de agir";
  if (s.pending) return "Escolha um item primeiro";
  return null;
}

const energyError = (s: Survivor, cost: number): string | null => (s.energy < cost ? "Falta energia" : null);

const hasZombies = (state: State, place: PlaceId): boolean => zombiesAt(state, place).length > 0;

/* Move and doors */

export const moveCost = (state: State, s: Survivor): number =>
  ACTION_COST.move + (zombiesAt(state, s.place).some((z) => !z.dormant) ? ESCAPE_COST : 0);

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

function doorAction(state: State, s: Survivor, id: DoorId, what: DoorAction): void {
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
    const planks = s.items.find((i) => i.kind === "planks");
    if (planks) removeItem(s, planks.id);
    door.state = "reinforced";
    door.hp = REINFORCED_DOOR_HP;
    addNoise(state, s.place, ACTION_NOISE.reinforce, s);
  }
  const done = { open: "opened", close: "closed", reinforce: "reinforced" } as const;
  log(state, { type: "door", playerId: s.playerId, door: id, what: done[what] });
  if (what === "open") wakeBuilding(state, door);
}

/* Search */

export function searchError(state: State, s: Survivor): string | null {
  const error = actorError(state, s);
  if (error) return error;
  if (!buildingOf(s.place)) return "Só dá para vasculhar prédios";
  if (s.searched) return "Você já vasculhou nesta rodada";
  if (hasZombies(state, s.place)) return "Há zumbis aqui";
  if (stockAt(state, s.place).length === 0) return "Não há mais nada aqui";
  return energyError(s, ACTION_COST.search);
}

function search(state: State, s: Survivor): void {
  const place = s.place;
  const building = buildingOf(place);
  if (!building) return;
  const stock = state.stock[building];
  s.energy -= ACTION_COST.search;
  s.searched = true;
  addNoise(state, place, ACTION_NOISE.search, s);
  log(state, { type: "searched", playerId: s.playerId, place });
  const [first, second] = stock;
  if (first && second && s.items.some((i) => i.kind === "flashlight")) {
    stock.splice(0, 2);
    s.pending = { type: "search", place, building, options: [first, second] };
  } else if (first) {
    stock.shift();
    receiveItem(s, first);
  }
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
  const weapon = itemOf(s, itemId);
  if (!weapon || !isWeapon(weapon.kind)) return "Você não tem essa arma";
  if (weapon.charges === 0) return "Sem cargas";
  if (attackPlaces(state, s, weapon).length === 0) return "Nenhum zumbi ao alcance";
  return energyError(s, ACTION_COST.attack);
}

const HEALING: Partial<Record<Item["kind"], number>> = { bandage: BANDAGE_HEAL, medkit: MEDKIT_HEAL };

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
    const amount = Math.min(heal, target.maxHealth - target.health);
    s.energy -= useCost(item.kind);
    removeItem(s, item.id);
    target.health += amount;
    log(state, { type: "healed", playerId: s.playerId, targetId: target.playerId, amount });
  } else if (item.kind === "molotov" || item.kind === "alarm") {
    const place = input.place;
    if (!place || !throwPlaces(state, s, item.kind).includes(place)) return "Longe demais";
    s.energy -= useCost(item.kind);
    if (item.kind === "molotov") molotov(state, s, item, place);
    else {
      removeItem(s, item.id);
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
    removeItem(s, item.id);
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
  if (s.pending) return "Escolha um item primeiro";
  const offer = state.offers.find((o) => o.id === offerId && o.toId === s.playerId);
  if (!offer) return "Essa oferta não vale mais";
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
  if (s.ready) return "Desmarque Pronto antes de agir";
  if (s.pending?.type === "search") return "Escolha um item primeiro";
  return itemOf(s, itemId) ? null : NO_ITEM;
}

/* Others */

export function reviveError(state: State, s: Survivor, targetId: string): string | null {
  const error = actorError(state, s);
  if (error) return error;
  const target = survivorOf(state, targetId);
  if (!target || target.status !== "down") return "Essa pessoa não está caída";
  if (target.place !== s.place) return "Essa pessoa não está aqui";
  return energyError(s, ACTION_COST.revive);
}

export function shoutError(state: State, s: Survivor): string | null {
  return actorError(state, s) ?? energyError(s, ACTION_COST.shout);
}

function readiness(state: State, s: Survivor, ready: boolean): string | null {
  const error = presenceError(state, s);
  if (error) return error;
  if (ready && s.pending) return "Escolha um item primeiro";
  s.ready = ready;
  return null;
}

/** Applies an action of a survivor. Returns why not, having changed nothing. */
export function act(state: State, ctx: Ctx, s: Survivor, input: Input): string | null {
  switch (input.type) {
    case "move": {
      const error = moveError(state, s, input.to);
      if (error) return error;
      s.energy -= moveCost(state, s);
      log(state, { type: "moved", playerId: s.playerId, from: s.place, to: input.to });
      s.place = input.to;
      return null;
    }
    case "open":
    case "close":
    case "reinforce": {
      const error = doorError(state, s, input.door, input.type);
      if (!error) doorAction(state, s, input.door, input.type);
      return error;
    }
    case "search": {
      const error = searchError(state, s);
      if (!error) search(state, s);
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
      const weapon = itemOf(s, input.item);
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
      state.offers.push({
        id: state.nextId++,
        fromId: s.playerId,
        toId: input.toId,
        itemId: input.item,
        endsAt: ctx.now + OFFER_MS,
      });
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
      s.energy -= ACTION_COST.revive;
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
    case "ready":
      return readiness(state, s, input.ready);
    case "character":
    case "start":
      return "A partida já começou";
  }
}
