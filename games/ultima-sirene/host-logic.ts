import { BROADCAST, ITEMS, ZOMBIES, type ZombieKind } from "./constants";
import { PLACES, type Box, type DoorId, type PlaceId } from "./map";
import type { HostView, LogEntry, Result, SurvivorInfo, Zombie } from "./types";

export type NameOf = (playerId: string) => string;

const KIND_ORDER: readonly ZombieKind[] = ["colossus", "armored", "screamer", "sniffer", "walker"];

export interface ZombieStack {
  kind: ZombieKind;
  dormant: boolean;
  count: number;
  /** Lowest health of the stack. */
  health: number;
}

/** Zombies of one place, grouped by kind and sleep, the dangerous ones first. */
export function stackZombies(zombies: readonly Zombie[], place: PlaceId): ZombieStack[] {
  const stacks: ZombieStack[] = [];
  for (const z of zombies) {
    if (z.place !== place) continue;
    const stack = stacks.find((s) => s.kind === z.kind && s.dormant === z.dormant);
    if (stack) {
      stack.count += 1;
      stack.health = Math.min(stack.health, z.health);
    } else stacks.push({ kind: z.kind, dormant: z.dormant, count: 1, health: z.health });
  }
  return stacks.sort(
    (a, b) =>
      Number(a.dormant) - Number(b.dormant) ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind),
  );
}

const article = (place: PlaceId): "o" | "a" => PLACES[place].article;

export const atPlace = (place: PlaceId): string => `n${article(place)} ${PLACES[place].name}`;
export const toPlace = (place: PlaceId): string => `para ${article(place)} ${PLACES[place].name}`;

/** A door is named after its building. */
export function doorName(door: DoorId): string {
  const [a, b] = door.split("|") as [PlaceId, PlaceId];
  const place = PLACES[a].building ? a : b;
  return `porta d${article(place)} ${PLACES[place].name}`;
}

export function zombieCount(counts: Partial<Record<ZombieKind, number>>): string {
  const parts = KIND_ORDER.flatMap((kind) => {
    const n = counts[kind] ?? 0;
    return n > 0 ? [`${n} ${n === 1 ? ZOMBIES[kind].name : ZOMBIES[kind].plural}`] : [];
  });
  return parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}`
    : (parts[0] ?? "ninguém");
}

const DOOR_VERB = { opened: "abriu", closed: "fechou", reinforced: "reforçou" } as const;

export const RESULT_TEXT: Readonly<Record<Result, { title: string; detail: string }>> = {
  won: { title: "Sobreviveram!", detail: "A missão foi cumprida." },
  all_down: { title: "A cidade venceu", detail: "Não sobrou ninguém de pé." },
  out_of_time: { title: "Tarde demais", detail: "As rodadas acabaram antes da missão." },
};

/** In the log, `hits` is what a die needs, not how many hit. */
export const hitCount = (attack: { dice: readonly number[]; hits: number }): number =>
  attack.dice.filter((die) => die >= attack.hits).length;

/** One sentence (pt-BR) for the feed and the notices; null for what needs none. */
export function eventText(e: LogEntry, nameOf: NameOf): string | null {
  switch (e.type) {
    case "round":
      return `Começou a rodada ${e.round}`;
    case "moved":
      return `${nameOf(e.playerId)} foi ${toPlace(e.to)}`;
    case "door":
      return `${nameOf(e.playerId)} ${DOOR_VERB[e.what]} a ${doorName(e.door)}`;
    case "searched":
      return `${nameOf(e.playerId)} vasculhou ${article(e.place)} ${PLACES[e.place].name}`;
    case "attacked":
      return `${nameOf(e.playerId)} atacou com ${ITEMS[e.weapon].name}: ${e.kills.length > 0 ? `eliminou ${zombieCount(countKinds(e.kills))}` : hitCount(e) > 0 ? "feriu" : "errou"}`;
    case "molotov":
      return `${nameOf(e.playerId)} jogou um Molotov ${atPlace(e.place)}`;
    case "alarm":
      return `${nameOf(e.playerId)} armou um Despertador ${atPlace(e.place)}`;
    case "healed":
      return e.playerId === e.targetId
        ? `${nameOf(e.playerId)} recuperou ${e.amount} de vida`
        : `${nameOf(e.playerId)} curou ${e.amount} de vida de ${nameOf(e.targetId)}`;
    case "used":
      return `${nameOf(e.playerId)} usou ${ITEMS[e.item].name}`;
    case "gave":
      return `${nameOf(e.playerId)} deu ${ITEMS[e.item].name} a ${nameOf(e.toId)}`;
    case "refused":
      return `${nameOf(e.toId)} recusou o item de ${nameOf(e.playerId)}`;
    case "picked":
      return `${nameOf(e.playerId)} pegou ${ITEMS[e.item].name}`;
    case "dropped":
      return `${nameOf(e.playerId)} largou ${ITEMS[e.item].name} ${atPlace(e.place)}`;
    case "revived":
      return `${nameOf(e.playerId)} reanimou ${nameOf(e.targetId)}`;
    case "shouted":
      return `${nameOf(e.playerId)} chamou atenção ${atPlace(e.place)}`;
    case "woke":
      return `Zumbi acordou ${atPlace(e.place)}!`;
    case "mission_item":
      return `${nameOf(e.playerId)} ${e.what === "took" ? "pegou" : "instalou"} ${ITEMS[e.item].name} ${atPlace(e.place)}`;
    case "broadcast":
      return e.what === "started"
        ? "A transmissão começou!"
        : e.what === "held"
          ? "A transmissão resistiu mais uma rodada"
          : "Ninguém na rádio: a transmissão recomeça";
    case "screamed":
      return `Um grito ecoa ${atPlace(e.place)}`;
    case "bitten":
      return `${ZOMBIES[e.by].name} atacou ${nameOf(e.playerId)}: ${e.damage > 0 ? `${e.damage} de dano` : "o Colete segurou"}`;
    case "zombies_moved":
      return `${zombieCount({ [e.kind]: e.count })} ${e.count === 1 ? "foi" : "foram"} ${toPlace(e.to)}`;
    case "door_hit":
      return e.destroyed
        ? `Destruíram a ${doorName(e.door)}!`
        : `Batem na ${doorName(e.door)}: -${e.damage}`;
    case "arrived": {
      const total = Object.values(e.zombies).reduce((sum, n) => sum + n, 0);
      if (total === 0) return `Não chegou ninguém ${atPlace(e.place)}`;
      return `${total === 1 ? "Chegou" : "Chegaram"} ${zombieCount(e.zombies)} ${atPlace(e.place)}`;
    }
    case "fell":
      return `${nameOf(e.playerId)} caiu!`;
    case "died":
      return `${nameOf(e.playerId)} morreu`;
    case "left":
      return `${nameOf(e.playerId)} saiu da partida`;
    case "over":
      return RESULT_TEXT[e.result].detail;
  }
}

export function countKinds(kinds: readonly ZombieKind[]): Partial<Record<ZombieKind, number>> {
  const counts: Partial<Record<ZombieKind, number>> = {};
  for (const kind of kinds) counts[kind] = (counts[kind] ?? 0) + 1;
  return counts;
}

/** Events of the survivors phase that get a popup over the map. */
const NOTICES: ReadonlySet<LogEntry["type"]> = new Set<LogEntry["type"]>([
  "attacked",
  "molotov",
  "alarm",
  "healed",
  "revived",
  "shouted",
  "woke",
  "mission_item",
  "broadcast",
  "fell",
  "died",
]);
export const isNotice = (e: LogEntry): boolean => NOTICES.has(e.type);

const NOTICE_LIMIT = 12;

/** Adds to the queue; when it gets too long, the oldest ones other than attacks go first. */
export function enqueue(queue: readonly LogEntry[], fresh: readonly LogEntry[]): LogEntry[] {
  const next = [...queue, ...fresh.filter(isNotice)];
  while (next.length > NOTICE_LIMIT) {
    // Never the first one: it is on the screen.
    const at = next.findIndex((e, i) => i > 0 && e.type !== "attacked");
    next.splice(at === -1 ? 1 : at, 1);
  }
  return next;
}

/** How long a popup stays: shorter when more are waiting. */
export function noticeMs(waiting: number): number {
  if (waiting > 5) return 500;
  return waiting > 2 ? 800 : 1200;
}

export const SOUND_GAP_MS = 150;
const SOUND_MAX_WAIT_MS = 900;

/** When the next sound may start; null when the line is too long (the sound is dropped). */
export function soundSlot(now: number, freeAt: number): number | null {
  const at = Math.max(now, freeAt);
  return at - now > SOUND_MAX_WAIT_MS ? null : at;
}

export type PlaceSize = "big" | "medium" | "small";

/** Side of a piece of each size, in blocks. */
const PIECE = { big: 0.15, medium: 0.12 } as const;

/** How big the pieces of a place are drawn, by how many share its box. The name takes the room of two. */
export function placeSize(pieces: number, [left, top, right, bottom]: Box): PlaceSize {
  const fits = (side: number) =>
    Math.floor((right - left) / side) * Math.floor((bottom - top) / side) >= pieces + 2;
  if (fits(PIECE.big)) return "big";
  return fits(PIECE.medium) ? "medium" : "small";
}

export const holdsAntennas = (survivor: SurvivorInfo): number =>
  survivor.items.filter((item) => item.kind === "antenna").length;

export const PARTS = 3;

/** What the group has to do now, in one or two sentences. */
export function nextStep(
  view: Pick<HostView, "progress" | "places" | "survivors" | "round">,
): string {
  const { installed, broadcast } = view.progress;
  if (installed >= PARTS) {
    if (!broadcast || broadcast.from > view.round)
      return "A transmissão começa na próxima rodada. Vão para o Estúdio da Rádio!";
    return "Mantenham alguém de pé no Estúdio da Rádio até o fim da rodada.";
  }
  const where = view.places
    .filter((p) => p.floor.some((i) => i.kind === "antenna"))
    .map((p) => PLACES[p.id].name);
  const carried = view.survivors.reduce((sum, s) => sum + holdsAntennas(s), 0);
  if (carried === 0 && where.length > 0)
    return `${where.length === 1 ? "Peguem a peça" : "Peguem as peças"}: ${where.join(", ")}.`;
  if (where.length > 0) return `Instalem no Estúdio da Rádio. Falta pegar: ${where.join(", ")}.`;
  return carried === 1
    ? "Levem a peça ao Estúdio da Rádio e instalem."
    : "Levem as peças ao Estúdio da Rádio e instalem.";
}

export const broadcastText = (held: number): string => `${held} de ${BROADCAST.rounds}`;
