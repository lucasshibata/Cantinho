import { CHARACTERS, ITEMS, ZOMBIES, type ZombieKind } from "./constants";
import { PLACES, type DoorId, type PlaceId, type Side } from "./map";
import type { Actions, Item, LogEntry, PlayerView, SurvivorInfo, Zombie } from "./types";

/*
 * Pure logic of the phone. No rule is worked out here: costs, noise and what is blocked come from
 * the server (`view.actions`).
 */

export const placeName = (id: PlaceId): string => PLACES[id].name;

export const chancePercent = (hits: number): number => Math.round(((7 - hits) / 6) * 100);
export const chanceText = (hits: number): string => `${hits}+ = ${chancePercent(hits)}%`;

export const plural = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export type Panel = "setup" | "final" | "act" | "consult";

export function panelFor(view: PlayerView): Panel {
  if (view.phase === "final") return "final";
  if (view.spectator) return "consult";
  if (view.phase === "setup") return "setup";
  return view.phase === "survivors" && view.actions !== null ? "act" : "consult";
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
export function statusLine(view: PlayerView, meId: string): string {
  const mine = mySurvivor(view, meId);
  if (view.spectator || !mine) return "Você está assistindo a esta partida.";
  if (mine.status === "dead") return "Você morreu. Pode continuar acompanhando a partida.";
  if (mine.status === "down") {
    const left =
      mine.roundsToLive === null || mine.roundsToLive <= 1
        ? "É a última rodada para reanimarem você."
        : `Restam ${mine.roundsToLive} rodadas para reanimarem você.`;
    return `Você caiu. ${left}`;
  }
  if (view.phase === "horde")
    return view.hordeStep ? HORDE_TEXT[view.hordeStep] : "A horda está agindo…";
  return "Aguarde a sua vez de agir.";
}

export interface ZombieGroup {
  /** Zombies with the same key are the same choice. */
  key: string;
  kind: ZombieKind;
  health: number;
  dormant: boolean;
  ids: number[];
}

export function zombieGroups(zombies: readonly Zombie[]): ZombieGroup[] {
  const groups = new Map<string, ZombieGroup>();
  for (const { id, kind, health, dormant } of zombies) {
    const key = `${kind}:${health}:${dormant}`;
    const group = groups.get(key);
    if (group) group.ids.push(id);
    else groups.set(key, { key, kind, health, dormant, ids: [id] });
  }
  return [...groups.values()];
}

export function zombieText({
  kind,
  health,
  dormant,
}: Pick<ZombieGroup, "kind" | "health" | "dormant">): string {
  const spec = ZOMBIES[kind];
  const hurt = health < spec.health ? ` (vida ${health} de ${spec.health})` : "";
  return `${spec.name}${dormant ? " adormecido" : ""}${hurt}`;
}

/* ---------- Open sheet ---------- */

export type Sheet =
  | {
      kind: "attack";
      item: number | null;
      place: PlaceId | null;
      target: string | null;
      warned: string | null;
    }
  | { kind: "item"; item: number }
  | { kind: "use"; item: number; place: PlaceId | null }
  | { kind: "give"; item: number | null; toId: string | null };

export type AttackSheet = Extract<Sheet, { kind: "attack" }>;

export const newAttack = (item: number | null = null): AttackSheet => ({
  kind: "attack",
  item,
  place: null,
  target: null,
  warned: null,
});

export interface Reconciled {
  sheet: Sheet | null;
  /** Why something the player had chosen is gone. */
  notice: string | null;
}

const only = <T>(list: readonly T[]): T | null => (list.length === 1 ? (list[0] ?? null) : null);

const closed = (notice: string): Reconciled => ({ sheet: null, notice });

function reconcileAttack(sheet: AttackSheet, actions: Actions): Reconciled {
  let { item, place, target, warned } = sheet;
  let notice: string | null = null;
  const usable = actions.attacks.filter((a) => a.blocked === null);
  item ??= only(usable)?.item ?? null;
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
  place ??= only(attack.targets)?.place ?? null;
  const zombies = attack.targets.find((t) => t.place === place)?.zombies ?? [];
  const groups = zombieGroups(zombies);
  if (target !== null && !groups.some((g) => g.key === target)) {
    notice = "Aquele alvo mudou: escolha outro.";
    target = warned = null;
  }
  target ??= only(groups)?.key ?? null;
  const same =
    item === sheet.item &&
    place === sheet.place &&
    target === sheet.target &&
    warned === sheet.warned;
  return { sheet: same ? sheet : { kind: "attack", item, place, target, warned }, notice };
}

/** Keeps the open sheet while its choices are still possible. Returns the same object when nothing changed. */
export function reconcile(sheet: Sheet, view: PlayerView, meId: string): Reconciled {
  const items = mySurvivor(view, meId)?.items ?? [];
  const actions = view.actions;
  if (sheet.kind === "item") {
    return items.some((i) => i.id === sheet.item)
      ? { sheet, notice: null }
      : closed("Esse item não está mais com você.");
  }
  if (!actions) return closed("A fase dos sobreviventes acabou.");
  if (sheet.kind === "attack") return reconcileAttack(sheet, actions);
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

/** What one arrow (or one of its ways) does. */
export interface Way {
  to: PlaceId;
  input: { type: "move"; to: PlaceId } | { type: "open"; door: DoorId };
  blocked: string | null;
}

/** The ways on each side, in the order of the map. A closed door in the way is opened first. */
export function waysBySide(actions: Pick<Actions, "moves" | "doors">): Record<Side, Way[]> {
  const ways: Record<Side, Way[]> = { left: [], top: [], right: [], bottom: [] };
  for (const { to, side, blocked } of actions.moves) {
    const door = actions.doors.find((d) => d.to === to && d.what === "open" && d.blocked === null);
    ways[side].push(
      door
        ? { to, input: { type: "open", door: door.door }, blocked: null }
        : { to, input: { type: "move", to }, blocked },
    );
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

export function myAttack(entries: readonly LogEntry[], meId: string): AttackEntry | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    if (e && (e.type === "attacked" || e.type === "molotov") && e.playerId === meId) return e;
  }
  return null;
}

export function resultLines(entry: AttackEntry, nameOf: (id: string) => string): string[] {
  const lines: string[] = [];
  if (entry.type === "attacked") {
    // In the log, `hits` is the value a die needs, not how many hit.
    const hits = entry.dice.filter((die) => die >= entry.hits).length;
    lines.push(hits === 0 ? "Nenhum acerto." : `${plural(hits, "acerto", "acertos")}.`);
  }
  const kills = [...new Set(entry.kills)].map((kind) => {
    const count = entry.kills.filter((k) => k === kind).length;
    return `${count} ${count === 1 ? ZOMBIES[kind].name : ZOMBIES[kind].plural}`;
  });
  lines.push(kills.length ? `Eliminou ${listNames(kills)}.` : "Nenhum zumbi eliminado.");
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
    view.stepSeq,
    view.picks.find((p) => p.playerId === meId)?.character,
    mine && [mine.place, mine.health, mine.energy, mine.status, mine.ready, mine.items],
    view.pending,
    view.offersToMe.map((o) => o.id),
    view.myOffer?.id,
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

export const characterName = (survivor: Pick<SurvivorInfo, "character">): string =>
  CHARACTERS[survivor.character].name;

/** Standing survivors the phase is still waiting for, but this player. */
export const notReady = (view: PlayerView, meId: string): string[] =>
  view.survivors
    .filter((s) => s.playerId !== meId && s.status === "standing" && !s.ready)
    .map((s) => s.playerId);
