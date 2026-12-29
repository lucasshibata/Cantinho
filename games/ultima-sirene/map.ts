import { ZOMBIE_PATH_COST, type ItemKind } from "./constants";

/**
 * The city is made of square blocks (`BLOCKS`, one picture each). A block has rooms in the middle and
 * half of a street on some borders: put side by side, blocks complete the streets, and open borders
 * join two blocks into one building. A mission is an arrangement of blocks plus the names of its
 * streets. Every place is a rectangle, in blocks (1 = the side of a block), and what is next to what
 * comes from there: never assume where a place is.
 */
export type BuildingId = "market" | "school" | "police" | "radio" | "hospital" | "gas";
/** The first room of each building has its id. */
export type RoomId = BuildingId | "storage" | "classroom" | "cells" | "lounge" | "hall" | "ward" | "garage";
export type OutdoorId =
  | "harbor" | "station" | "west" | "east" | "hill" | "river"
  | "bandstand" | "center" | "post" | "workshops"
  | "clock" | "mill" | "tower" | "flowers" | "well"
  | "plaza" | "pumps";
export type PlaceId = RoomId | OutdoorId;

export interface Place {
  name: string;
  /** For the texts: "no" or "na". */
  article: "o" | "a";
  /** The building of a room; null outdoors. */
  building: BuildingId | null;
}

const outdoor = (article: Place["article"], name: string): Place => ({ name, article, building: null });
const room = (building: BuildingId, article: Place["article"], name: string): Place => ({ name, article, building });

export const PLACES: Readonly<Record<PlaceId, Place>> = {
  market: room("market", "o", "Mercado"),
  storage: room("market", "o", "Depósito"),
  school: room("school", "a", "Biblioteca"),
  classroom: room("school", "a", "Sala de Aula"),
  police: room("police", "a", "Delegacia"),
  cells: room("police", "a", "Carceragem"),
  radio: room("radio", "o", "Estúdio da Rádio"),
  lounge: room("radio", "a", "Recepção da Rádio"),
  hospital: room("hospital", "a", "Recepção do Hospital"),
  hall: room("hospital", "o", "Corredor do Hospital"),
  ward: room("hospital", "a", "Enfermaria"),
  gas: room("gas", "a", "Loja do Posto"),
  garage: room("gas", "a", "Oficina do Posto"),
  pumps: outdoor("o", "Pátio do Posto"),
  plaza: outdoor("a", "Praça Central"),
  harbor: outdoor("a", "Rua do Porto"),
  station: outdoor("a", "Rua da Estação"),
  west: outdoor("a", "Avenida Oeste"),
  east: outdoor("a", "Avenida Leste"),
  hill: outdoor("a", "Rua da Serra"),
  river: outdoor("a", "Rua do Rio"),
  bandstand: outdoor("a", "Rua do Coreto"),
  center: outdoor("a", "Rua do Cinema"),
  post: outdoor("a", "Rua dos Correios"),
  workshops: outdoor("a", "Rua do Teatro"),
  clock: outdoor("a", "Travessa do Relógio"),
  mill: outdoor("a", "Travessa do Moinho"),
  tower: outdoor("a", "Travessa da Torre"),
  flowers: outdoor("a", "Travessa das Flores"),
  well: outdoor("a", "Travessa do Poço"),
};

/** What can be found in each building, in any of its rooms. */
export const STOCK: Readonly<Record<BuildingId, readonly ItemKind[]>> = {
  hospital: ["bandage", "bandage", "bandage", "medkit", "medkit", "energy", "knife"],
  police: ["pistol", "pistol", "shotgun", "rifle", "ammo", "ammo", "vest"],
  radio: ["flashlight", "alarm", "alarm", "bandage", "ammo", "crowbar", "vest"],
  market: ["knife", "bat", "crossbow", "energy", "energy", "bandage", "molotov"],
  school: ["bat", "bandage", "flashlight", "alarm", "planks", "planks", "ammo"],
  gas: ["fuel", "fuel", "molotov", "molotov", "chainsaw", "axe", "planks"],
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const BUILDING_IDS = Object.keys(STOCK) as BuildingId[];

/** Left, top, right, bottom. */
export type Box = readonly [number, number, number, number];
export type Side = "left" | "top" | "right" | "bottom";

interface Block {
  /** Sheet and position of the picture: `/ultima-sirene/blocos/<art>.webp`. */
  art: string;
  /** Boxes from 0 to 1. A room that goes on in the next block has the same id there. */
  rooms: Partial<Record<PlaceId, Box>>;
  /** Rooms joined by an opening, always free. */
  openings?: readonly (readonly [PlaceId, PlaceId])[];
  /** Doors to the outside: on which side of the room, and where along it. */
  doors?: readonly { room: RoomId; side: Side; at: number }[];
}

/** Where the outer walls are, in every block. */
const [A, B] = [0.17, 0.83];

export type BlockId = "market" | "school" | "police" | "radio" | "hospitalWest" | "hospitalEast" | "plaza" | "gas";
export const BLOCKS: Readonly<Record<BlockId, Block>> = {
  market: {
    art: "1-4",
    rooms: { market: [A, A, 0.55, B], storage: [0.55, A, B, B] },
    openings: [["market", "storage"]],
    doors: [{ room: "market", side: "bottom", at: 0.39 }],
  },
  school: {
    art: "1-5",
    rooms: { classroom: [A, A, 0.5, B], school: [0.5, A, B, B] },
    openings: [["classroom", "school"]],
    doors: [{ room: "school", side: "bottom", at: 0.67 }],
  },
  police: {
    art: "1-2",
    rooms: { police: [A, A, B, 0.54], cells: [A, 0.54, B, B] },
    openings: [["police", "cells"]],
    doors: [
      { room: "police", side: "left", at: 0.47 },
      { room: "cells", side: "bottom", at: 0.5 },
    ],
  },
  radio: {
    art: "1-3",
    rooms: { radio: [A, A, 0.39, B], lounge: [0.39, A, B, B] },
    openings: [["radio", "lounge"]],
    doors: [
      { room: "lounge", side: "bottom", at: 0.5 },
      { room: "lounge", side: "right", at: 0.47 },
    ],
  },
  hospitalWest: {
    art: "5-1",
    rooms: { hospital: [A, A, 0.56, B], hall: [0.56, A, 1, B] },
    openings: [["hospital", "hall"]],
    doors: [
      { room: "hospital", side: "top", at: 0.5 },
      { room: "hospital", side: "left", at: 0.5 },
      { room: "hospital", side: "bottom", at: 0.5 },
    ],
  },
  hospitalEast: {
    art: "5-2",
    rooms: { hall: [0, A, 0.44, B], ward: [0.44, A, B, B] },
    openings: [["hall", "ward"]],
    doors: [{ room: "ward", side: "right", at: 0.5 }],
  },
  plaza: { art: "3-1", rooms: { plaza: [A, A, B, B] } },
  gas: {
    art: "1-6",
    rooms: { gas: [A, A, 0.5, 0.56], garage: [0.5, A, B, 0.56], pumps: [A, 0.56, B, B] },
    doors: [
      { room: "gas", side: "bottom", at: 0.38 },
      { room: "garage", side: "bottom", at: 0.66 },
    ],
  },
};

export interface Link {
  a: PlaceId;
  b: PlaceId;
  /** Where the door is; null for a free passage. */
  door: { x: number; y: number; vertical: boolean } | null;
}

export interface Layout {
  columns: number;
  rows: number;
  blocks: readonly BlockId[];
  /** From top to bottom and left to right: the order that breaks ties. */
  places: readonly PlaceId[];
  areas: Partial<Record<PlaceId, Box>>;
  links: readonly Link[];
  neighbors: Partial<Record<PlaceId, readonly PlaceId[]>>;
}

type Streets = Partial<Record<OutdoorId, Box>>;

const union = (a: Box | undefined, b: Box): Box =>
  a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b;

/** Two boxes share a piece of border, not only a corner. */
function touch(a: Box, b: Box): boolean {
  const [near, enough] = [0.01, 0.1];
  const across = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const down = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return (Math.abs(across) < near && down > enough) || (Math.abs(down) < near && across > enough);
}

const inside = ([left, top, right, bottom]: Box, x: number, y: number): boolean =>
  x > left && x < right && y > top && y < bottom;

/** The door of a block at (column, row), with a point just outside of it. */
function placeDoor(box: Box, side: Side, at: number, column: number, row: number) {
  const vertical = side === "left" || side === "right";
  const line = box[(["left", "top", "right", "bottom"] as const).indexOf(side)] ?? 0;
  const x = column + (vertical ? line : at);
  const y = row + (vertical ? at : line);
  const out = side === "left" || side === "top" ? -0.05 : 0.05;
  return { x, y, vertical, outX: vertical ? x + out : x, outY: vertical ? y : y + out };
}

function buildLayout(columns: number, blocks: readonly BlockId[], streets: Streets): Layout {
  const areas: Partial<Record<PlaceId, Box>> = { ...streets };
  const at = (index: number) => ({ column: index % columns, row: Math.floor(index / columns) });
  blocks.forEach((id, i) => {
    const { column, row } = at(i);
    for (const [place, [l, t, r, b]] of Object.entries(BLOCKS[id].rooms) as [PlaceId, Box][])
      areas[place] = union(areas[place], [column + l, row + t, column + r, row + b]);
  });
  const boxes = Object.entries(areas) as [PlaceId, Box][];
  const middle = (box: Box) => [box[1] + box[3], box[0] + box[2]] as const;
  boxes.sort(([, a], [, b]) => middle(a)[0] - middle(b)[0] || middle(a)[1] - middle(b)[1]);
  const places = boxes.map(([place]) => place);

  const links: Link[] = [];
  const link = (a: PlaceId, b: PlaceId, door: Link["door"]) => {
    const [first, second] = places.indexOf(a) < places.indexOf(b) ? [a, b] : [b, a];
    links.push({ a: first, b: second, door });
  };
  const outdoors = boxes.filter(([place]) => PLACES[place].building === null);
  outdoors.forEach(([a, boxA], i) => {
    for (const [b, boxB] of outdoors.slice(i + 1)) if (touch(boxA, boxB)) link(a, b, null);
  });
  blocks.forEach((id, i) => {
    const { column, row } = at(i);
    for (const [a, b] of BLOCKS[id].openings ?? []) link(a, b, null);
    for (const { room: from, side, at: along } of BLOCKS[id].doors ?? []) {
      const box = BLOCKS[id].rooms[from];
      if (!box) continue;
      const { outX, outY, ...door } = placeDoor(box, side, along, column, row);
      const to = outdoors.find(([, area]) => inside(area, outX, outY));
      if (to) link(from, to[0], door);
    }
  });
  const near = (place: PlaceId) =>
    places.filter((other) => links.some((l) => (l.a === place && l.b === other) || (l.b === place && l.a === other)));
  const neighbors = Object.fromEntries(places.map((place) => [place, near(place)]));
  return { columns, rows: blocks.length / columns, blocks, places, areas, links, neighbors };
}

export type MissionId = "radio";

/** Where the parts of mission "radio" are installed and the transmission happens. */
export const RADIO_PLACE: PlaceId = "radio";

export interface Mission {
  name: string;
  /** One line: what to do. */
  goal: string;
  layout: Layout;
  start: RoomId;
  /** Where the horde comes in. */
  entrances: readonly OutdoorId[];
  /** Rooms with a sleeping walker. */
  sleepers: readonly RoomId[];
  /** Mission items on the floor at the start. */
  items: readonly { place: PlaceId; kind: ItemKind }[];
}

/** To add a mission, arrange blocks in another way and name the streets (`map.test.ts` checks it). */
export const MISSIONS: Readonly<Record<MissionId, Mission>> = {
  radio: {
    name: "Sinal de Rádio",
    goal: "Instale as 3 Peças de Antena no Estúdio da Rádio e defenda a transmissão por 2 rodadas.",
    // prettier-ignore
    layout: buildLayout(4, [
      "market",       "school",       "police", "radio",
      "hospitalWest", "hospitalEast", "plaza",  "gas",
    ], {
      harbor: [0, 0, 2, A], station: [2, 0, 4, A],
      west: [0, A, A, 1 + B], east: [3 + B, A, 4, 1 + B],
      clock: [B, A, 1 + A, B], mill: [1 + B, A, 2 + A, B], tower: [2 + B, A, 3 + A, B],
      bandstand: [A, B, 1, 1 + A], center: [1, B, 2, 1 + A], post: [2, B, 3, 1 + A], workshops: [3, B, 3 + B, 1 + A],
      flowers: [1 + B, 1 + A, 2 + A, 1 + B], well: [2 + B, 1 + A, 3 + A, 1 + B],
      hill: [0, 1 + B, 2, 2], river: [2, 1 + B, 4, 2],
    }),
    start: "school",
    entrances: ["harbor", "river", "west", "east"],
    sleepers: ["storage", "cells", "radio", "ward", "garage"],
    items: [
      { place: "storage", kind: "antenna" },
      { place: "cells", kind: "antenna" },
      { place: "garage", kind: "antenna" },
    ],
  },
};

/** "place|place", the first one of the layout first. */
export type DoorId = `${PlaceId}|${PlaceId}`;

export type DoorState = "open" | "closed" | "reinforced" | "destroyed";
export interface Door {
  id: DoorId;
  a: PlaceId;
  b: PlaceId;
  state: DoorState;
  /** Kept while open; 0 when destroyed. */
  hp: number;
}

/** In the order of the layout. */
export const neighbors = (layout: Layout, place: PlaceId): readonly PlaceId[] => layout.neighbors[place] ?? [];

/** Which way `to` is from `from`, both neighbours: the border they share. */
export function sideOf(layout: Layout, from: PlaceId, to: PlaceId): Side {
  const [a, b] = [layout.areas[from], layout.areas[to]];
  if (!a || !b) return "top";
  const near = 0.01;
  if (Math.abs(a[0] - b[2]) < near) return "left";
  if (Math.abs(a[2] - b[0]) < near) return "right";
  return Math.abs(a[1] - b[3]) < near ? "top" : "bottom";
}

/** Every connection between a building and the outside has a door. */
export const doorIds = (layout: Layout): DoorId[] =>
  layout.links.flatMap((l): DoorId[] => (l.door ? [`${l.a}|${l.b}`] : []));

export const doorBetween = (doors: readonly Door[], a: PlaceId, b: PlaceId): Door | undefined =>
  doors.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));

export const isPassable = (door: Door | undefined): boolean =>
  door === undefined || door.state === "open" || door.state === "destroyed";

/** What a zombie pays to cross, given the door in the way (if any). */
export function zombieStep(door: Door | undefined): number {
  if (door === undefined || isPassable(door)) return ZOMBIE_PATH_COST.free;
  return door.state === "reinforced" ? ZOMBIE_PATH_COST.reinforced : ZOMBIE_PATH_COST.closed;
}

/** Cheapest cost from `from` to every place; places that can't be reached are missing. */
export function costs(layout: Layout, from: PlaceId, step: (a: PlaceId, b: PlaceId) => number): Map<PlaceId, number> {
  const best = new Map<PlaceId, number>([[from, 0]]);
  const queue: PlaceId[] = [from];
  for (let place = queue.shift(); place !== undefined; place = queue.shift()) {
    for (const next of neighbors(layout, place)) {
      const cost = (best.get(place) ?? 0) + step(place, next);
      if (cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost);
        queue.push(next);
      }
    }
  }
  return best;
}

/** For survivors and shots: steps through free passages only. */
export const walkDistances = (layout: Layout, doors: readonly Door[], from: PlaceId): Map<PlaceId, number> =>
  costs(layout, from, (a, b) => (isPassable(doorBetween(doors, a, b)) ? 1 : Infinity));

/** For zombies: doors cost more. */
export const zombieDistances = (layout: Layout, doors: readonly Door[], from: PlaceId): Map<PlaceId, number> =>
  costs(layout, from, (a, b) => zombieStep(doorBetween(doors, a, b)));

/** Next place of the cheapest path of a zombie; ties go to the first of the layout. Null when already there. */
export function zombieNextStep(layout: Layout, doors: readonly Door[], from: PlaceId, to: PlaceId): PlaceId | null {
  if (from === to) return null;
  // Costs are the same both ways, so distances from the destination are enough.
  const left = zombieDistances(layout, doors, to);
  let best: PlaceId | null = null;
  let bestCost = Infinity;
  for (const next of neighbors(layout, from)) {
    const cost = zombieStep(doorBetween(doors, from, next)) + (left.get(next) ?? Infinity);
    if (cost < bestCost) {
      best = next;
      bestCost = cost;
    }
  }
  return best;
}
