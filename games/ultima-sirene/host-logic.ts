import {
  ALARM,
  BANDAGE_HEAL,
  BROADCAST,
  CARD_SHOW_MS,
  DICE_SHOW_MS,
  energyAt,
  EVENTS,
  ENERGY_DRINK,
  isMissionItem,
  ITEMS,
  isWeapon,
  MEDKIT_HEAL,
  MOLOTOV,
  PERKS,
  RESEARCHES,
  SAMPLE_KINDS,
  VEST_ABSORBS,
  WEAPONS,
  ZOMBIES,
  type EventId,
  type Group,
  type ItemKind,
  type ZombieKind,
} from "./constants";
import {
  borderSides,
  isStreet,
  MISSIONS,
  placeOf,
  type Box,
  type DoorId,
  type Layout,
  type MissionId,
  type PlaceId,
  type Side,
} from "./map";
import type { HostView, LogEntry, Result, Zombie } from "./types";

export type NameOf = (playerId: string) => string;

const KIND_ORDER: readonly ZombieKind[] = ["colossus", "armored", "screamer", "sniffer", "walker"];

export interface ZombieStack {
  kind: ZombieKind;
  count: number;
  /** Lowest health of the stack. */
  health: number;
}

/** Zombies of one place, grouped by kind, the dangerous ones first. */
export function stackZombies(zombies: readonly Zombie[], place: PlaceId): ZombieStack[] {
  const stacks: ZombieStack[] = [];
  for (const z of zombies) {
    if (z.place !== place) continue;
    const stack = stacks.find((s) => s.kind === z.kind);
    if (stack) {
      stack.count += 1;
      stack.health = Math.min(stack.health, z.health);
    } else stacks.push({ kind: z.kind, count: 1, health: z.health });
  }
  return stacks.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

/** What a group of a card brings, the dangerous ones first. */
export const groupEntries = (group: Group): [ZombieKind, number][] =>
  KIND_ORDER.flatMap((kind): [ZombieKind, number][] => {
    const n = group[kind] ?? 0;
    return n > 0 ? [[kind, n]] : [];
  });

const article = (place: PlaceId): "o" | "a" => placeOf(place).article;

export const atPlace = (place: PlaceId): string => `n${article(place)} ${placeOf(place).name}`;
export const toPlace = (place: PlaceId): string => `para ${article(place)} ${placeOf(place).name}`;

/** A door is named after its building. */
export function doorName(door: DoorId): string {
  const [a, b] = door.split("|") as [PlaceId, PlaceId];
  const place = placeOf(a).building ? a : b;
  return `porta d${article(place)} ${placeOf(place).name}`;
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
  won: { title: "Sobreviveram!", detail: "Missão cumprida: o grupo escapou da cidade." },
  all_down: { title: "A cidade venceu", detail: "Não sobrou ninguém de pé." },
  too_few: { title: "O ônibus ficou", detail: "Sobrou menos da metade do grupo: não dá mais para partir." },
};

/** In the log, `hits` is what a die needs, not how many hit. */
export const hitCount = (attack: { dice: readonly number[]; hits: number }): number =>
  attack.dice.filter((die) => die >= attack.hits).length;

/** The horde comes in by "A", "B"...: the same letters as in the blocks of the map. */
export const entranceLetter = (entrances: readonly PlaceId[], place: PlaceId): string =>
  String.fromCharCode(65 + Math.max(0, entrances.indexOf(place)));

/** What the card of the round does, with what it drew. */
export function roundEventText(event: EventId, place: PlaceId | null, entrances: readonly PlaceId[]): string {
  if (!place) return EVENTS[event].text;
  const entrance = entranceLetter(entrances, place);
  switch (event) {
    case "box":
      return `Uma Bandagem e uma Munição apareceram ${atPlace(place)}.`;
    case "roadblock":
      return `A entrada ${entrance} está fechada: os grupos vêm pelas outras.`;
    case "cry":
      return `Um Gritador chega pela entrada ${entrance}, além dos grupos.`;
    default:
      return EVENTS[event].text;
  }
}

/** "instalou" only for the parts of the radio. */
const deliveredVerb = (item: ItemKind): string => (item === "antenna" ? "instalou" : "entregou");

/** One sentence (pt-BR) for the feed and the notices; null for what needs none. */
export function eventText(
  e: LogEntry,
  nameOf: NameOf,
  entrances: readonly PlaceId[],
): string | null {
  switch (e.type) {
    case "round":
      return `Começou a rodada ${e.round}`;
    case "rolled":
      return `${nameOf(e.playerId)} tirou ${e.die} no dado`;
    case "turn":
      return `Vez de ${nameOf(e.playerId)}`;
    case "leveled": {
      const extra = energyAt(e.level) - energyAt(e.level - 1);
      const gain = extra > 0 ? ` e ganhou +${extra} ação por turno` : "";
      return `${nameOf(e.playerId)} chegou ao nível ${e.level}${gain}!`;
    }
    case "moved":
      if (isStreet(e.to)) return null;
      return `${nameOf(e.playerId)} foi ${toPlace(e.to)}`;
    case "door":
      return `${nameOf(e.playerId)} ${DOOR_VERB[e.what]} a ${doorName(e.door)}`;
    case "searched":
      return `${nameOf(e.playerId)} vasculhou ${isStreet(e.place) ? "um carro" : `${article(e.place)} ${placeOf(e.place).name}`} e achou ${e.items.map((kind) => ITEMS[kind].name).join(" e ")}`;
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
    case "decoy":
      return `${nameOf(e.playerId)} fez barulho ${atPlace(e.place)}`;
    case "mission_item":
      return `${nameOf(e.playerId)} ${e.what === "took" ? "pegou" : deliveredVerb(e.item)} ${ITEMS[e.item].name} ${atPlace(e.place)}`;
    case "broadcast":
      return e.what === "started"
        ? "A transmissão começou!"
        : e.what === "held"
          ? "A transmissão resistiu mais uma rodada"
          : e.what === "done"
            ? "Transmissão completa! Fujam pela saída!"
            : "Ninguém na rádio: a transmissão recomeça";
    case "sample":
      return `O ${ZOMBIES[e.kind].name} deixou uma Amostra ${atPlace(e.place)}`;
    case "research":
      return e.done >= RESEARCHES
        ? "Pesquisa completa! Fujam pela saída!"
        : `${nameOf(e.playerId)} concluiu a pesquisa ${e.done} de ${RESEARCHES}`;
    case "departed":
      return `${nameOf(e.playerId)} deu a partida no ônibus!`;
    case "event":
      return `${EVENTS[e.event].name}: ${roundEventText(e.event, e.place, entrances)}`;
    case "determination":
      return "Determinação! Cada um escolhe um bônus no celular";
    case "perk":
      return `${nameOf(e.playerId)} escolheu ${PERKS[e.perk].name}`;
    case "watched":
      return `${nameOf(e.playerId)}, de vigia, fez barulho ${atPlace(e.place)}`;
    case "peeked":
      return `${nameOf(e.playerId)}, de vigia, espiou o próximo evento`;
    case "takeover":
      return `${nameOf(e.byId)} vai jogar por ${nameOf(e.playerId)}`;
    case "screamed":
      return `Um grito ecoa ${atPlace(e.place)}`;
    case "bitten":
      return `${ZOMBIES[e.by].name} atacou ${nameOf(e.playerId)}: ${e.damage > 0 ? `${e.damage} de dano` : "o Colete segurou"}`;
    case "zombies_moved":
      // From street to street the map tells it better.
      if (isStreet(e.to)) return null;
      return `${zombieCount({ [e.kind]: e.count })} ${e.count === 1 ? "foi" : "foram"} ${toPlace(e.to)}`;
    case "door_hit":
      return e.destroyed
        ? `Destruíram a ${doorName(e.door)}!`
        : `Batem na ${doorName(e.door)}: -${e.damage}`;
    case "zombie_card": {
      if (e.reason === "house")
        return `${nameOf(e.playerId ?? "")} abriu ${houseOf(e.place)}: ${zombieCount(e.zombies)}`;
      const total = Object.values(e.zombies).reduce((sum, n) => sum + n, 0);
      const by = `pela entrada ${entranceLetter(entrances, e.place)}`;
      if (total === 0) return `Não chegou ninguém ${by}`;
      return `${total === 1 ? "Chegou" : "Chegaram"} ${zombieCount(e.zombies)} ${by}`;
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

/** "o Mercado", "a Delegacia": a building goes by the name of its first room. */
export function houseOf(place: PlaceId): string {
  const house = placeOf(place).building ?? place;
  return `${article(house)} ${placeOf(house).name}`;
}

export type CardDraw = Extract<LogEntry, { type: "searched" | "zombie_card" | "event" }>;

/** A card drawn by a survivor, or the event of the round: it is shown whole, on the TV, in the queue of notices. */
export const isCardDraw = (e: LogEntry): e is CardDraw =>
  e.type === "searched" || e.type === "event" || (e.type === "zombie_card" && e.reason === "house");

/** The cards of the groups that arrive: shown one at a time during the step of the arrival. */
export const arrivalCards = (events: readonly LogEntry[]) =>
  events.flatMap((e) => (e.type === "zombie_card" && e.reason === "arrival" ? [e] : []));

/** The words over a card being shown. */
export function drawCaption(
  e: CardDraw,
  nameOf: NameOf,
  entrances: readonly PlaceId[],
): { title: string; detail: string | null } {
  if (e.type === "searched")
    return {
      title: `${nameOf(e.playerId)} encontrou`,
      detail: e.items.length > 1 ? "Escolhe uma" : null,
    };
  if (e.type === "event")
    return { title: "Evento da rodada", detail: null };
  const who = zombieCount(e.zombies);
  return {
    title:
      e.reason === "house"
        ? `${nameOf(e.playerId ?? "")} abriu ${houseOf(e.place)}`
        : `Entrada ${entranceLetter(entrances, e.place)}`,
    detail: who === "ninguém" ? "Ninguém!" : who,
  };
}

/** Events of the survivors phase that get a popup over the map. */
const NOTICES: ReadonlySet<LogEntry["type"]> = new Set<LogEntry["type"]>([
  "attacked",
  "molotov",
  "alarm",
  "healed",
  "revived",
  "shouted",
  "decoy",
  "mission_item",
  "sample",
  "research",
  "watched",
  "takeover",
  "leveled",
  "broadcast",
  "fell",
  "died",
]);
export const isNotice = (e: LogEntry): boolean => isCardDraw(e) || NOTICES.has(e.type);

const NOTICE_LIMIT = 12;

/**
 * Adds to the queue. An attack goes straight to the screen, in place of what was there: its dice are
 * thrown while the phone throws them, and the map waits for them (`useRollingAttack`). When
 * it gets too long, the oldest ones go first. Cards stay.
 */
export function enqueue(queue: readonly LogEntry[], fresh: readonly LogEntry[]): LogEntry[] {
  const attack = fresh.findLastIndex((e) => e.type === "attacked");
  const next =
    attack < 0 ? [...queue, ...fresh.filter(isNotice)] : fresh.slice(attack).filter(isNotice);
  while (next.length > NOTICE_LIMIT) {
    // Never the first one: it is on the screen.
    const at = next.findIndex((e, i) => i > 0 && !isCardDraw(e));
    if (at === -1) break;
    next.splice(at, 1);
  }
  return next;
}

/** How long a popup stays: shorter when more are waiting. */
export function noticeMs(waiting: number): number {
  if (waiting > 5) return 500;
  return waiting > 2 ? 800 : 1200;
}

/** Cards and dice always have their whole time. */
export function noticeDuration(e: LogEntry, waiting: number): number {
  if (e.type === "attacked") return DICE_SHOW_MS;
  return isCardDraw(e) ? CARD_SHOW_MS : noticeMs(waiting);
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

/** How big the pieces of a place are drawn, by how many share its box. The badges take the room of one. */
export function placeSize(pieces: number, [left, top, right, bottom]: Box): PlaceSize {
  const fits = (side: number) =>
    Math.floor((right - left) / side) * Math.floor((bottom - top) / side) >= pieces + 1;
  if (fits(PIECE.big)) return "big";
  return fits(PIECE.medium) ? "medium" : "small";
}

const isPart = (item: { kind: ItemKind }): boolean => isMissionItem(item.kind);

/** The words of each mission. */
const DELIVERY: Readonly<Record<MissionId, { one: string; many: string; where: string; verb: string }>> = {
  radio: { one: "a Peça de Antena", many: "Peças de Antena", where: "ao Estúdio da Rádio", verb: "instalem" },
  bus: { one: "o item", many: "itens do ônibus", where: "ao ônibus, na Praça Central", verb: "entreguem" },
  sample: { one: "a Amostra", many: "Amostras", where: "à Recepção do Hospital", verb: "entreguem" },
};

type Progress = Pick<HostView, "progress" | "places" | "survivors" | "round" | "gate" | "crewNeeded">;

/** Everything was delivered: how the mission ends. */
function lastStep({ progress, round, crewNeeded }: Progress): string {
  if (progress.id === "bus")
    return `Tudo entregue! Reúnam todos os que estão de pé no ônibus (ao menos ${crewNeeded}) e partam.`;
  if (progress.id === "sample")
    return `Pesquisem na Recepção do Hospital: uma vez por pessoa em cada rodada (${progress.research} de ${RESEARCHES}).`;
  const { broadcast } = progress;
  if (!broadcast || broadcast.from > round)
    return "A transmissão começa na próxima rodada. Vão para o Estúdio da Rádio!";
  return "Mantenham alguém de pé no Estúdio da Rádio até o fim da rodada.";
}

/** What the group has to do now, in one or two sentences. */
export function nextStep(view: Progress): string {
  const { id, installed, escape, samples } = view.progress;
  if (escape && view.gate)
    return `Missão cumprida! Todos os que estão de pé precisam chegar à saída.`;
  if (installed >= MISSIONS[id].total) return lastStep(view);
  const { one, many, where, verb } = DELIVERY[id];
  const left = view.places.flatMap((p) => p.floor.filter(isPart)).length;
  const carried = view.survivors.reduce((sum, s) => sum + s.items.filter(isPart).length, 0);
  if (left > 0) {
    const pick = left === 1 ? `${one} que falta` : `${id === "bus" ? "os" : "as"} ${left} ${many}`;
    return carried + installed === 0
      ? `Peguem ${pick}: são os quadros amarelos do mapa.`
      : `Peguem ${pick}. Depois levem ${where} (o símbolo azul).`;
  }
  if (carried > 0 || id !== "sample") return `Levem o que falta ${where} e ${verb}.`;
  const missing = SAMPLE_KINDS.filter((kind) => !samples.includes(kind)).map((kind) => `um ${ZOMBIES[kind].name}`);
  return `Eliminem ${joinNames(missing)}: o primeiro de cada tipo deixa uma Amostra.`;
}

const joinNames = (names: readonly string[]): string =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : (names[0] ?? "");

export const broadcastText = (held: number): string => `${held} de ${BROADCAST.rounds}`;

const KIND_LABELS: Partial<Record<ItemKind, string>> = {
  bandage: "Cura",
  medkit: "Cura",
  energy: "Energia",
  ammo: "Recarga",
  fuel: "Recarga",
  planks: "Material",
  molotov: "Explosivo",
  alarm: "Distração",
  vest: "Proteção",
  flashlight: "Equipamento",
  antenna: "Missão",
  key: "Missão",
  canister: "Missão",
  sample: "Missão",
};

export const itemKindLabel = (kind: ItemKind): string => {
  if (!isWeapon(kind)) return KIND_LABELS[kind] ?? "Item";
  return WEAPONS[kind].range > 0 ? "Disparo" : "Corpo a corpo";
};

const noiseText = (noise: number): string => (noise > 0 ? `Barulho ${noise}` : "Sem barulho");

/** The numbers printed on a card; `charges`: what this copy still has (undefined = a new one). */
export function itemFacts(kind: ItemKind, charges?: number | null): string[] {
  if (isWeapon(kind)) {
    const w = WEAPONS[kind];
    const reach =
      w.range === 0
        ? "No próprio local"
        : `Distância ${w.minRange > 0 ? `${w.minRange} a ` : "até "}${w.range}`;
    return [
      `${w.dice} ${w.dice === 1 ? "dado" : "dados"}`,
      `Acerta com ${w.hits}+`,
      `Dano ${w.damage}`,
      noiseText(w.noise),
      reach,
      w.charges === null ? "Usos sem limite" : `Cargas ${charges ?? w.charges}/${w.charges}`,
    ];
  }
  switch (kind) {
    case "bandage":
      return [`Cura ${BANDAGE_HEAL}`, "1 uso"];
    case "medkit":
      return [`Cura ${MEDKIT_HEAL}`, "1 uso"];
    case "energy":
      return [`Energia +${ENERGY_DRINK}`, "1 uso"];
    case "ammo":
    case "fuel":
      return ["Carga cheia", "1 uso"];
    case "planks":
      return charges ? [charges === 1 ? "Resta 1 porta" : `Restam ${charges} portas`] : ["1 uso"];
    case "molotov":
      return [
        `Dano ${MOLOTOV.damage}`,
        `Distância até ${MOLOTOV.range}`,
        noiseText(MOLOTOV.noise),
        "1 uso",
      ];
    case "alarm":
      return [`Distância até ${ALARM.range}`, noiseText(ALARM.noise), "1 uso"];
    case "vest":
      return [`Absorve ${charges ?? VEST_ABSORBS}/${VEST_ABSORBS}`, "Usa sozinho"];
    case "flashlight":
      return ["Usa sozinha", "Sem limite"];
    case "key":
    case "canister":
      return ["Leve ao ônibus"];
    case "sample":
      return ["Leve ao Hospital"];
    default:
      return ["Leve à rádio"];
  }
}

/** Size of the block that marks the gate, in rem: half of it sticks out of the board. */
export const GATE_TILE = { width: 5, height: 3.6 } as const;

export interface GateMark {
  /** The border of the map the block lies on. */
  side: Side;
  /** Centre of the block, in blocks: exactly on that border. */
  x: number;
  y: number;
}

/** The block lies at the start of the stretch, to leave the rest of it for the pieces: how far its centre is, in blocks. */
const GATE_AT = 0.14;
const along = (from: number, to: number): number => Math.min(from + GATE_AT, (from + to) / 2);

/** A corner street touches two borders: the one along its longer side wins. */
export function gateMark(layout: Pick<Layout, "columns" | "rows" | "blocks">, box: Box): GateMark {
  const [left, top, right, bottom] = box;
  const [across, down] = [right - left, bottom - top];
  const [x, y] = [along(left, right), along(top, bottom)];
  const marks: Record<Side, GateMark & { length: number }> = {
    top: { side: "top", x, y: top, length: across },
    bottom: { side: "bottom", x, y: bottom, length: across },
    left: { side: "left", x: left, y, length: down },
    right: { side: "right", x: right, y, length: down },
  };
  const best = borderSides(layout, box)
    .map((side) => marks[side])
    .sort((a, b) => b.length - a.length)[0];
  return best ? { side: best.side, x: best.x, y: best.y } : { side: "top", x, y };
}

/** What is left of the gate street for the pieces: after the centre of the block. */
export function gatePieces([left, top, right, bottom]: Box, side: Side): Box {
  return side === "top" || side === "bottom"
    ? [along(left, right), top, right, bottom]
    : [left, along(top, bottom), right, bottom];
}

/**
 * The view without the groups whose card was not shown yet: neither the zombies on the map nor the
 * lines of the log give them away. The newest zombies are the ones of the last cards.
 */
export function beforeCards(view: HostView, waiting: readonly CardDraw[]): HostView {
  if (waiting.length === 0) return view;
  const seqs = new Set(waiting.map((e) => e.seq));
  const count = waiting.reduce(
    (sum, e) =>
      sum + (e.type === "zombie_card" ? Object.values(e.zombies).reduce((a, b) => a + b, 0) : 0),
    0,
  );
  const zombies = [...view.zombies].sort((a, b) => a.id - b.id);
  return {
    ...view,
    zombies: zombies.slice(0, zombies.length - count),
    log: view.log.filter((e) => !seqs.has(e.seq)),
  };
}
