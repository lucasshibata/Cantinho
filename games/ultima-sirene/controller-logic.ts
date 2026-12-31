import { CHARACTERS, energyAt, isTrap, ITEMS, ZOMBIES, type Group, type ItemKind, type ZombieKind } from "./constants";
import {
  isCrossing,
  isStreet,
  placeOf,
  wayTo,
  type DoorId,
  type Layout,
  type PlaceId,
  type Side,
} from "./map";
import type { Actions, Item, LogEntry, PlayerView, SurvivorInfo, Zombie } from "./types";

/*
 * Pure logic of the phone. No rule is worked out here: costs, noise and what is blocked come from
 * the server (`view.actions`).
 */

/* ---------- Places: told by what they are and which way, streets have no names ---------- */

/** A very short word for a place. */
export const shortName = (place: PlaceId): string => {
  if (!isStreet(place)) return placeOf(place).name;
  return isCrossing(place) ? "Cruzamento" : "Rua";
};

const SIDE_TEXT: Readonly<Record<Side, string>> = {
  left: "para a esquerda",
  top: "para cima",
  right: "para a direita",
  bottom: "para baixo",
};

/** "Aqui", or "Rua · 2 para a direita, 1 para cima". */
export function whereText(layout: Layout, from: PlaceId, to: PlaceId): string {
  if (from === to) return "Aqui";
  const steps = new Map<Side, number>();
  for (const leg of wayTo(layout, from, to))
    steps.set(leg.side, (steps.get(leg.side) ?? 0) + leg.steps);
  const way = [...steps].map(([side, count]) => `${count} ${SIDE_TEXT[side]}`).join(", ");
  return `${shortName(to)} · ${way}`;
}

const distance = (layout: Layout, from: PlaceId, to: PlaceId): number =>
  wayTo(layout, from, to).reduce((sum, leg) => sum + leg.steps, 0);

/** A copy with the nearest places first. */
export const nearestFirst = <T>(
  layout: Layout,
  from: PlaceId,
  list: readonly T[],
  placeFrom: (entry: T) => PlaceId,
): T[] =>
  [...list].sort(
    (a, b) => distance(layout, from, placeFrom(a)) - distance(layout, from, placeFrom(b)),
  );

const DOOR_SIDE: Readonly<Record<Side, string>> = {
  left: "à esquerda",
  top: "de cima",
  right: "à direita",
  bottom: "de baixo",
};

export const doorText = (side: Side): string => `porta ${DOOR_SIDE[side]}`;

export const chancePercent = (hits: number): number => Math.round(((7 - hits) / 6) * 100);
export const chanceText = (hits: number): string => `${hits}+ = ${chancePercent(hits)}%`;

export const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export type Panel = "setup" | "order" | "final" | "act" | "watch";

export function panelFor(view: PlayerView): Panel {
  if (view.phase === "final") return "final";
  if (view.spectator) return "watch";
  if (view.phase === "setup" || view.phase === "order") return view.phase;
  return view.phase === "survivors" && view.actions !== null ? "act" : "watch";
}

export const mySurvivor = (view: PlayerView, meId: string): SurvivorInfo | undefined =>
  view.survivors.find((s) => s.playerId === meId);

const HORDE_TEXT = {
  shout: "Os Gritadores estão gritando…",
  attack: "Os zumbis estão atacando…",
  move: "Os zumbis estão se movendo…",
  arrive: "Novos zumbis estão chegando…",
} as const;

/** What is happening, for who can't act. */
export function statusLine(view: PlayerView, meId: string, nameOf: (id: string) => string): string {
  const mine = mySurvivor(view, meId);
  if (view.spectator || !mine) return "Você está assistindo a esta partida.";
  if (view.determination)
    return `Determinação: esperando a escolha de ${listNames(view.determination.waiting.map(nameOf))}.`;
  if (mine.status === "dead") return "Você morreu, mas continua de vigia: pode ajudar uma vez por rodada.";
  if (mine.status === "down") {
    const left =
      mine.roundsToLive === null || mine.roundsToLive <= 1
        ? "É a última rodada para reanimarem você."
        : `Restam ${mine.roundsToLive} rodadas para reanimarem você.`;
    return `Você caiu. ${left}`;
  }
  if (view.phase === "horde")
    return view.hordeStep ? HORDE_TEXT[view.hordeStep] : "A horda está agindo…";
  return view.turn ? `Vez de ${nameOf(view.turn)}. Aguarde a sua.` : "Aguarde a sua vez.";
}

export interface ZombieGroup {
  /** Zombies with the same key are the same choice. */
  key: string;
  kind: ZombieKind;
  health: number;
  ids: number[];
}

export function zombieGroups(zombies: readonly Zombie[]): ZombieGroup[] {
  const groups = new Map<string, ZombieGroup>();
  for (const { id, kind, health } of zombies) {
    const key = `${kind}:${health}`;
    const group = groups.get(key);
    if (group) group.ids.push(id);
    else groups.set(key, { key, kind, health, ids: [id] });
  }
  return [...groups.values()];
}

export function zombieText({ kind, health }: Pick<ZombieGroup, "kind" | "health">): string {
  const spec = ZOMBIES[kind];
  const hurt = health < spec.health ? ` (vida ${health} de ${spec.health})` : "";
  return `${spec.name}${hurt}`;
}

/* ---------- Open sheet ---------- */

export type Sheet =
  | {
      kind: "attack";
      item: number | null;
      place: PlaceId | null;
      target: string | null;
      warned: string | null;
      /** A step opened again from the summary: it stays open even with a single choice. */
      reopened: "place" | "target" | null;
    }
  | { kind: "item"; item: number }
  | { kind: "ability" }
  | { kind: "levels" }
  | { kind: "decoy" }
  /** Of who died: noise anywhere. */
  | { kind: "watch" }
  | { kind: "depart" }
  | { kind: "use"; item: number; place: PlaceId | null }
  | { kind: "give"; item: number | null; toId: string | null };

export type AttackSheet = Extract<Sheet, { kind: "attack" }>;

export const newAttack = (item: number | null = null): AttackSheet => ({
  kind: "attack",
  item,
  place: null,
  target: null,
  warned: null,
  reopened: null,
});

export interface Reconciled {
  sheet: Sheet | null;
  /** Why something the player had chosen is gone. */
  notice: string | null;
}

const only = <T>(list: readonly T[]): T | null => (list.length === 1 ? (list[0] ?? null) : null);

const closed = (notice: string): Reconciled => ({ sheet: null, notice });

function reconcileAttack(sheet: AttackSheet, actions: Actions): Reconciled {
  const { item, reopened } = sheet;
  let { place, target, warned } = sheet;
  let notice: string | null = null;
  const usable = actions.attacks.filter((a) => a.blocked === null);
  // The weapon is always chosen by hand, even when there is only one.
  if (item === null) {
    return usable.length === 0
      ? closed(actions.attacks[0]?.blocked ?? "Não há mais o que atacar.")
      : { sheet, notice };
  }
  const attack = actions.attacks.find((a) => a.item === item);
  if (!attack) return closed("Essa arma não está mais com você.");
  if (attack.blocked !== null) return closed(attack.blocked);
  if (place !== null && !attack.targets.some((t) => t.place === place)) {
    notice = "Não há mais alvo naquele local: escolha outro.";
    place = target = warned = null;
  }
  if (reopened !== "place") place ??= only(attack.targets)?.place ?? null;
  const zombies = attack.targets.find((t) => t.place === place)?.zombies ?? [];
  const groups = zombieGroups(zombies);
  if (target !== null && !groups.some((g) => g.key === target)) {
    notice = "Aquele alvo mudou: escolha outro.";
    target = warned = null;
  }
  if (reopened !== "target") target ??= only(groups)?.key ?? null;
  const same = place === sheet.place && target === sheet.target && warned === sheet.warned;
  return { sheet: same ? sheet : { ...sheet, place, target, warned }, notice };
}

/** Keeps the open sheet while its choices are still possible. Returns the same object when nothing changed. */
export function reconcile(sheet: Sheet, view: PlayerView, meId: string): Reconciled {
  const items = mySurvivor(view, meId)?.items ?? [];
  const actions = view.actions;
  if (sheet.kind === "ability" || sheet.kind === "levels") return { sheet, notice: null };
  if (sheet.kind === "item") {
    return items.some((i) => i.id === sheet.item)
      ? { sheet, notice: null }
      : closed("Esse item não está mais com você.");
  }
  if (sheet.kind === "watch") return { sheet: view.watch?.blocked === null ? sheet : null, notice: null };
  if (!actions) return closed("Seu turno acabou.");
  if (sheet.kind === "attack") return reconcileAttack(sheet, actions);
  if (sheet.kind === "decoy") {
    if (!actions.decoy) return closed("O rádio não está disponível.");
    return actions.decoy.blocked === null ? { sheet, notice: null } : closed(actions.decoy.blocked);
  }
  if (sheet.kind === "depart") {
    const blocked = actions.depart ? actions.depart.blocked : "Não dá mais para partir.";
    return blocked === null ? { sheet, notice: null } : closed(blocked);
  }
  if (sheet.kind === "use") {
    const use = actions.uses.find((u) => u.item === sheet.item);
    if (!use) return closed("Esse item não está mais com você.");
    if (use.blocked !== null) return closed(use.blocked);
    if (sheet.place !== null && !use.places.some((p) => p.place === sheet.place)) {
      return { sheet: { ...sheet, place: null }, notice: "Aquele local não está mais ao alcance." };
    }
    return { sheet, notice: null };
  }
  if (actions.give.blocked !== null) return closed(actions.give.blocked);
  const open = actions.give.to.filter((p) => p.blocked === null);
  let { item, toId } = sheet;
  let notice: string | null = null;
  if (item !== null && !items.some((i) => i.id === item))
    return closed("Esse item não está mais com você.");
  if (toId !== null && !open.some((p) => p.playerId === toId)) {
    notice = "Essa pessoa não pode mais receber o item.";
    toId = null;
  }
  item ??= only(items)?.id ?? null;
  toId ??= only(actions.give.to) === null ? null : (only(open)?.playerId ?? null);
  const same = item === sheet.item && toId === sheet.toId;
  return { sheet: same ? sheet : { kind: "give", item, toId }, notice };
}

/* ---------- Arrows ---------- */

/** What one arrow does. */
export interface Way {
  to: PlaceId;
  input: { type: "move"; to: PlaceId } | { type: "open"; door: DoorId };
  blocked: string | null;
  /** There is a closed door in the way. */
  door: boolean;
}

/** The way on each side, if any. A closed door in the way is opened first. */
export function waysBySide(actions: Pick<Actions, "moves" | "doors">): Record<Side, Way | null> {
  const ways: Record<Side, Way | null> = { left: null, top: null, right: null, bottom: null };
  for (const { to, side, blocked } of actions.moves) {
    const door = actions.doors.find((d) => d.to === to && d.what === "open");
    ways[side] =
      door && door.blocked === null
        ? { to, input: { type: "open", door: door.door }, blocked: null, door: true }
        : { to, input: { type: "move", to }, blocked, door: door !== undefined };
  }
  return ways;
}

/* ---------- Log: vibration and results ---------- */

export const lastSeq = (log: readonly LogEntry[]): number => log[log.length - 1]?.seq ?? 0;

export const entriesAfter = (log: readonly LogEntry[], seq: number): LogEntry[] =>
  log.filter((e) => e.seq > seq);

/** The strongest vibration the new entries ask for; null for none. */
export function vibrationFor(entries: readonly LogEntry[], meId: string): number[] | null {
  if (entries.some((e) => e.type === "fell" && e.playerId === meId)) return [400, 100, 400];
  const hurt = entries.some(
    (e) =>
      (e.type === "bitten" && e.playerId === meId && e.damage > 0) ||
      ((e.type === "attacked" || e.type === "molotov") && e.friendly.includes(meId)),
  );
  return hurt ? [200, 80, 200] : null;
}

export type AttackEntry = Extract<LogEntry, { type: "attacked" | "molotov" }>;

export type FoundEntry = Extract<LogEntry, { type: "searched" }>;
export type HouseEntry = Extract<LogEntry, { type: "zombie_card" }>;
/** What opens by itself on the phone: the result of my attack and the cards I drew. */
export type NewsEntry = AttackEntry | FoundEntry | HouseEntry;

function isMyNews(entry: LogEntry, meId: string): entry is NewsEntry {
  switch (entry.type) {
    case "attacked":
    case "molotov":
    case "zombie_card":
      return entry.playerId === meId;
    // Two cards (flashlight) are shown by the choice itself.
    case "searched":
      return entry.playerId === meId && entry.items.length === 1;
    default:
      return false;
  }
}

/** Adds the new entries to the queue; after being away everything is old news. */
export function queueNews(
  queue: readonly NewsEntry[],
  fresh: readonly LogEntry[],
  meId: string,
  away: boolean,
): readonly NewsEntry[] {
  if (away) return queue.length ? [] : queue;
  const added = fresh.filter((e): e is NewsEntry => isMyNews(e, meId));
  return added.length ? [...queue, ...added] : queue;
}

/** "2 Errantes e 1 Farejador"; "" for nobody. */
export function zombieCount(group: Group): string {
  return listNames(
    (Object.keys(group) as ZombieKind[]).flatMap((kind) => {
      const count = group[kind] ?? 0;
      return count > 0 ? [plural(count, ZOMBIES[kind].name, ZOMBIES[kind].plural)] : [];
    }),
  );
}

export function resultLines(entry: AttackEntry, nameOf: (id: string) => string): string[] {
  const lines: string[] = [];
  if (entry.type === "attacked") {
    // In the log, `hits` is the value a die needs, not how many hit.
    const hits = entry.dice.filter((die) => die >= entry.hits).length;
    lines.push(hits === 0 ? "Nenhum acerto." : `${plural(hits, "acerto", "acertos")}.`);
  }
  const kills: Group = {};
  for (const kind of entry.kills) kills[kind] = (kills[kind] ?? 0) + 1;
  lines.push(entry.kills.length ? `Eliminou ${zombieCount(kills)}.` : "Nenhum zumbi eliminado.");
  const levels = entry.kills.reduce((sum, kind) => sum + ZOMBIES[kind].levels, 0);
  if (levels > 0) lines.push(`+${plural(levels, "nível", "níveis")}.`);
  const hit = [...new Set(entry.friendly)].map(
    (id) => `${nameOf(id)} (${entry.friendly.filter((f) => f === id).length} de dano)`,
  );
  if (hit.length) lines.push(`Fogo amigo: ${listNames(hit)}.`);
  return lines;
}

/* ---------- Others ---------- */

/** Changes when something of this player changes: releases the lock against double taps. */
export function lockSignature(view: PlayerView, meId: string): string {
  const mine = mySurvivor(view, meId);
  return JSON.stringify([
    view.phase,
    view.setup,
    view.stepSeq,
    view.mission,
    view.map,
    view.difficulty,
    view.actingAs,
    view.perkFor,
    view.takeovers,
    view.watch?.blocked,
    view.order.waiting.includes(meId),
    view.picks.find((p) => p.playerId === meId)?.character,
    mine && [mine.place, mine.health, mine.energy, mine.status, mine.done, mine.items],
    view.pending,
    view.offersToMe.map((o) => o.id),
    view.myOffer?.id,
    view.actions?.decoy?.blocked,
  ]);
}

export function findItem(view: PlayerView, meId: string, id: number): Item | undefined {
  const mine = mySurvivor(view, meId);
  return (
    mine?.items.find((i) => i.id === id) ??
    view.places.find((p) => p.id === mine?.place)?.floor.find((i) => i.id === id)
  );
}

export const itemName = (item: Item | undefined): string => (item ? ITEMS[item.kind].name : "Item");

/** "Instalar" only for the parts of the radio. */
export const deliverText = (item: Item | undefined): string => (item?.kind === "antenna" ? "Instalar" : "Entregar");

/** What each danger gives to who gets there. Only the horde grows in the ones that give nothing. */
export function dangerGain(danger: number): string {
  if (danger === 1) return `${energyAt(1)} ações por turno`;
  const extra = energyAt(danger) - energyAt(danger - 1);
  if (extra <= 0) return "Sem bônus novo";
  return `+${plural(extra, "ação", "ações")} por turno (${energyAt(danger)} no total)`;
}

/** Used with one tap: nothing to choose. */
export const isDirectUse = (kind: ItemKind): boolean => kind === "energy" || isTrap(kind);
export const useVerb = (kind: ItemKind): string => (isTrap(kind) ? "Armar" : "Usar");

export const characterName = (survivor: Pick<SurvivorInfo, "character">): string =>
  CHARACTERS[survivor.character].name;
