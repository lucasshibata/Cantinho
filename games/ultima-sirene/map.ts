import { ZOMBIE_PATH_COST, type ItemKind } from "./constants";

/**
 * The city is made of square blocks (`BLOCKS`, one picture each). A block has rooms in the middle and
 * half of a street on some borders: put side by side, blocks complete the streets, and open borders
 * join two blocks into one building. A map is an arrangement of blocks, with empty squares if it isn't
 * a rectangle; its streets come from there, cut by crosswalks into crossings and stretches. Every place is a rectangle, in blocks (1 = the
 * side of a block), with at most ONE way out on each side (up, right, down, left). What is next to what
 * comes from the geometry: never assume where a place is.
 */
export type BuildingId = "market" | "school" | "police" | "radio" | "hospital" | "gas";
/** The first room of each building has its id. */
export type RoomId =
  BuildingId | "storage" | "classroom" | "cells" | "lounge" | "hall" | "ward" | "garage";
/**
 * A piece of street, by its column and row in a grid where the even ones are streets and the odd ones
 * are blocks: two even numbers are a crossing, one odd is a stretch between two crossings.
 */
export type StreetId = `s${number}-${number}`;
export type OutdoorId = StreetId | "plaza" | "pumps" | "yard";
export type PlaceId = RoomId | OutdoorId;
type NamedPlace = Exclude<PlaceId, StreetId>;

export interface Place {
  name: string;
  /** For the texts: "no" or "na". */
  article: "o" | "a";
  /** The building of a room; null outdoors. */
  building: BuildingId | null;
}

const outdoor = (article: Place["article"], name: string): Place => ({
  name,
  article,
  building: null,
});
const room = (building: BuildingId, article: Place["article"], name: string): Place => ({
  name,
  article,
  building,
});

const NAMED: Readonly<Record<NamedPlace, Place>> = {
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
  yard: outdoor("a", "Saída da Oficina"),
};
const CROSSING = outdoor("o", "cruzamento");
const STRETCH = outdoor("a", "rua");

const isNamed = (place: PlaceId): place is NamedPlace => Object.hasOwn(NAMED, place);
export const isStreet = (place: PlaceId): place is StreetId => !isNamed(place);
const gridOf = (street: StreetId): number[] => street.slice(1).split("-").map(Number);
export const isCrossing = (place: PlaceId): boolean =>
  isStreet(place) && gridOf(place).every((n) => n % 2 === 0);

/** What a place is called. Streets have no names of their own. */
export function placeOf(place: PlaceId): Place {
  if (isNamed(place)) return NAMED[place];
  return isCrossing(place) ? CROSSING : STRETCH;
}

export const BUILDING_IDS = [
  ...new Set(Object.values(NAMED).flatMap((place) => place.building ?? [])),
];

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
  /** Sides of outdoor places shut by a barrier: they touch the street there, but nobody passes. */
  barriers?: readonly { place: PlaceId; side: Side }[];
}

/** Where the outer walls are, in every block. */
const [A, B] = [0.17, 0.83];

export type BlockId =
  "market" | "school" | "police" | "radio" | "hospitalWest" | "hospitalEast" | "plaza" | "gas";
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
    rooms: {
      gas: [A, A, 0.5, 0.56],
      garage: [0.5, A, B, 0.56],
      pumps: [A, 0.56, 0.5, B],
      yard: [0.5, 0.56, B, B],
    },
    doors: [
      { room: "gas", side: "bottom", at: 0.38 },
      { room: "garage", side: "bottom", at: 0.66 },
    ],
    // Both would be "up" from the same stretch of street.
    barriers: [
      { place: "pumps", side: "bottom" },
      { place: "yard", side: "bottom" },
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
  /** Row by row; null = nothing there (the map is not a rectangle). */
  blocks: readonly (BlockId | null)[];
  /** From top to bottom and left to right: the order that breaks ties. */
  places: readonly PlaceId[];
  areas: Partial<Record<PlaceId, Box>>;
  links: readonly Link[];
  neighbors: Partial<Record<PlaceId, readonly PlaceId[]>>;
  barriers: readonly { place: PlaceId; side: Side }[];
  /** Streets with a car: it can be searched like a room. */
  cars: readonly StreetId[];
}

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

/** What a block gives to the streets of a column (or row) of the grid: the half on its side, or its whole middle. */
function streetParts(at: number): { block: number; from: number; to: number }[] {
  const block = Math.floor(at / 2);
  if (at % 2 === 1) return [{ block, from: block + A, to: block + B }];
  return [
    { block: block - 1, from: block - 1 + B, to: block },
    { block, from: block, to: block + A },
  ];
}

type HasBlock = (column: number, row: number) => boolean;

/**
 * Crossings and stretches of street around the blocks, but where a building goes from one block to the
 * next. Beside an empty square there is only half a street.
 */
function streetsOf(
  columns: number,
  rows: number,
  has: HasBlock,
  rooms: readonly Box[],
): Partial<Record<PlaceId, Box>> {
  const streets: Partial<Record<PlaceId, Box>> = {};
  for (let c = 0; c <= 2 * columns; c++) {
    for (let r = 0; r <= 2 * rows; r++) {
      if (c % 2 === 1 && r % 2 === 1) continue;
      let box: Box | undefined;
      for (const x of streetParts(c))
        for (const y of streetParts(r))
          if (has(x.block, y.block)) box = union(box, [x.from, y.from, x.to, y.to]);
      if (!box) continue;
      const [left, top, right, bottom] = box;
      if (rooms.some((other) => inside(other, (left + right) / 2, (top + bottom) / 2))) continue;
      streets[`s${c}-${r}`] = box;
    }
  }
  return streets;
}

type Squares = Pick<Layout, "columns" | "rows" | "blocks">;

/** There is a block at this point, in blocks. */
export const onBlock = ({ columns, rows, blocks }: Squares, x: number, y: number): boolean =>
  x > 0 && y > 0 && x < columns && y < rows && blocks[Math.floor(y) * columns + Math.floor(x)] != null;

const JUST_OUTSIDE = 0.01;

/** The sides of a box with nothing beyond them: the outer border of the map, or of an empty square in it. */
export function borderSides(layout: Squares, [left, top, right, bottom]: Box): Side[] {
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  const beyond: readonly (readonly [Side, number, number])[] = [
    ["top", x, top - JUST_OUTSIDE],
    ["bottom", x, bottom + JUST_OUTSIDE],
    ["left", left - JUST_OUTSIDE, y],
    ["right", right + JUST_OUTSIDE, y],
  ];
  return beyond.flatMap(([side, px, py]) => (onBlock(layout, px, py) ? [] : [side]));
}

/** The quarter of a crossing at an inner corner that is over an empty square, where there is no picture. */
export function emptyCorner(layout: Layout, place: PlaceId): { right: boolean; bottom: boolean } | null {
  const box = layout.areas[place];
  if (!box || !isCrossing(place)) return null;
  const [left, top, right, bottom] = box;
  const corners = [false, true].flatMap((toRight) => [false, true].map((down) => ({ right: toRight, bottom: down })));
  return (
    corners.find(
      (c) =>
        !onBlock(
          layout,
          c.right ? right - JUST_OUTSIDE : left + JUST_OUTSIDE,
          c.bottom ? bottom - JUST_OUTSIDE : top + JUST_OUTSIDE,
        ),
    ) ?? null
  );
}

/** How much of the street a crosswalk takes, in blocks, and how far apart its stripes are. */
export const CROSSWALK = { deep: 0.07, stripe: 0.045 } as const;

/**
 * The crosswalks: one where each stretch of street meets a crossing, inside the stretch and as wide as
 * it (beside an empty square the stretch is half a street, and the crossing may be a whole one).
 */
export function crosswalks(layout: Layout): { box: Box; vertical: boolean }[] {
  return layout.links.flatMap(({ a, b }): { box: Box; vertical: boolean }[] => {
    if (!isStreet(a) || !isStreet(b)) return [];
    const [stretch, crossing] = isCrossing(a) ? [b, a] : [a, b];
    const box = layout.areas[stretch];
    if (!box) return [];
    const [left, top, right, bottom] = box;
    const { deep } = CROSSWALK;
    switch (sideOf(layout, stretch, crossing)) {
      case "left":
        return [{ box: [left, top, left + deep, bottom], vertical: true }];
      case "right":
        return [{ box: [right - deep, top, right, bottom], vertical: true }];
      case "top":
        return [{ box: [left, top, right, top + deep], vertical: false }];
      default:
        return [{ box: [left, bottom - deep, right, bottom], vertical: false }];
    }
  });
}

function buildLayout(
  columns: number,
  blocks: readonly (BlockId | null)[],
  cars: readonly StreetId[],
): Layout {
  const rows = blocks.length / columns;
  const areas: Partial<Record<PlaceId, Box>> = {};
  const at = (index: number) => ({ column: index % columns, row: Math.floor(index / columns) });
  const present = blocks.flatMap((id, i) => (id ? [{ id, ...at(i) }] : []));
  const has: HasBlock = (column, row) => present.some((b) => b.column === column && b.row === row);
  present.forEach(({ id, column, row }) => {
    for (const [place, [l, t, r, b]] of Object.entries(BLOCKS[id].rooms) as [PlaceId, Box][])
      areas[place] = union(areas[place], [column + l, row + t, column + r, row + b]);
  });
  Object.assign(areas, streetsOf(columns, rows, has, Object.values(areas) as Box[]));
  const boxes = Object.entries(areas) as [PlaceId, Box][];
  const middle = (box: Box) => [box[1] + box[3], box[0] + box[2]] as const;
  boxes.sort(([, a], [, b]) => middle(a)[0] - middle(b)[0] || middle(a)[1] - middle(b)[1]);
  const places = boxes.map(([place]) => place);

  const links: Link[] = [];
  const link = (a: PlaceId, b: PlaceId, door: Link["door"]) => {
    const [first, second] = places.indexOf(a) < places.indexOf(b) ? [a, b] : [b, a];
    links.push({ a: first, b: second, door });
  };
  const outdoors = boxes.filter(([place]) => placeOf(place).building === null);
  const barriers = present.flatMap(({ id }) => BLOCKS[id].barriers ?? []);
  const shut = (a: PlaceId, b: PlaceId): boolean =>
    barriers.some(
      ({ place, side }) =>
        (place === a && sideOf({ areas }, a, b) === side) ||
        (place === b && sideOf({ areas }, b, a) === side),
    );
  outdoors.forEach(([a, boxA], i) => {
    for (const [b, boxB] of outdoors.slice(i + 1))
      if (touch(boxA, boxB) && !shut(a, b)) link(a, b, null);
  });
  present.forEach(({ id, column, row }) => {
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
    places.filter((other) =>
      links.some((l) => (l.a === place && l.b === other) || (l.b === place && l.a === other)),
    );
  const neighbors = Object.fromEntries(places.map((place) => [place, near(place)]));
  return { columns, rows, blocks, places, areas, links, neighbors, barriers, cars };
}

export type MapId = "grid" | "corner" | "cross" | "horseshoe" | "zigzag";

/** A shape of the city. Every map has the same eight blocks, so any mission can be played on any of them. */
export interface CityMap {
  name: string;
  layout: Layout;
  /** Where the horde comes in: stretches of street on the border. */
  entrances: readonly StreetId[];
}

/** An empty square. */
const __ = null;

/** To add a map, arrange the blocks in another way and say where the cars and the entrances are (`map.test.ts` checks it). */
// prettier-ignore
export const MAPS: Readonly<Record<MapId, CityMap>> = {
  grid: {
    name: "Quarteirão",
    layout: buildLayout(4, [
      "market",       "school",       "police", "radio",
      "hospitalWest", "hospitalEast", "plaza",  "gas",
    ], ["s2-1", "s3-2", "s6-1", "s4-3", "s7-2", "s1-2"]),
    // Two opposite corners; the gate is drawn near the other two.
    entrances: ["s1-0", "s0-1", "s8-3", "s7-4"],
  },
  corner: {
    name: "Esquina",
    layout: buildLayout(4, [
      "market",       "school",       __,      __,
      "police",       "radio",        __,      __,
      "hospitalWest", "hospitalEast", "plaza", "gas",
    ], ["s2-1", "s1-2", "s3-2", "s2-3", "s6-5", "s5-6"]),
    entrances: ["s1-0", "s0-1", "s8-5", "s7-6"],
  },
  cross: {
    name: "Cruz",
    layout: buildLayout(4, [
      __,    "market",       "school",       __,
      "gas", "hospitalWest", "hospitalEast", "radio",
      __,    "police",       "plaza",        __,
    ], ["s4-1", "s3-2", "s5-2", "s2-3", "s6-3", "s3-4"]),
    entrances: ["s3-0", "s5-0", "s0-3", "s1-4"],
  },
  horseshoe: {
    name: "Ferradura",
    layout: buildLayout(4, [
      "market", __,             __,             "school",
      "police", __,             __,             "radio",
      "plaza",  "hospitalWest", "hospitalEast", "gas",
    ], ["s1-2", "s7-2", "s1-4", "s7-4", "s2-1", "s6-1"]),
    entrances: ["s1-0", "s7-0", "s3-6", "s5-6"],
  },
  zigzag: {
    name: "Zigue-zague",
    layout: buildLayout(4, [
      "market", "school",       "police",       __,
      __,       "hospitalWest", "hospitalEast", __,
      __,       "plaza",        "radio",        "gas",
    ], ["s2-1", "s3-2", "s4-1", "s5-4", "s4-5", "s6-5"]),
    entrances: ["s1-0", "s0-1", "s8-5", "s7-6"],
  },
};
export const MAP_IDS = Object.keys(MAPS) as MapId[];

export const layoutOf = (view: { map: MapId }): Layout => MAPS[view.map].layout;

export type MissionId = "radio" | "bus" | "sample";

export interface Mission {
  name: string;
  /** One line: what to do. */
  goal: string;
  /** Where the mission items are delivered and the mission ends. The same place exists in every map. */
  objective: PlaceId;
  /** Mission items on the floor at the start. */
  items: readonly { place: PlaceId; kind: ItemKind }[];
  /** How many have to be delivered. */
  total: number;
  /** Noise of each delivery. */
  deliverNoise: number;
}

export const MISSIONS: Readonly<Record<MissionId, Mission>> = {
  radio: {
    name: "Sinal de Rádio",
    goal: "Instalem as 3 Peças de Antena no Estúdio da Rádio, defendam a transmissão por 2 rodadas e fujam pela saída.",
    objective: "radio",
    items: [
      { place: "storage", kind: "antenna" },
      { place: "cells", kind: "antenna" },
      { place: "garage", kind: "antenna" },
    ],
    total: 3,
    deliverNoise: 0,
  },
  bus: {
    name: "Último Ônibus",
    goal: "Levem a Chave e os 2 Galões ao ônibus, na Praça Central, e partam com todos os que estão de pé.",
    objective: "plaza",
    items: [
      { place: "cells", kind: "key" },
      { place: "storage", kind: "canister" },
      { place: "garage", kind: "canister" },
    ],
    total: 3,
    deliverNoise: 1,
  },
  sample: {
    name: "Amostra Zero",
    goal: "Eliminem um Farejador, um Gritador e um Blindado, levem as amostras ao Hospital, façam 3 pesquisas e fujam pela saída.",
    objective: "hospital",
    items: [],
    total: 3,
    deliverNoise: 0,
  },
};
export const MISSION_IDS = Object.keys(MISSIONS) as MissionId[];

/** The rooms of a building, in the order of the places of the map. */
export const roomsOf = (layout: Layout, building: BuildingId): PlaceId[] =>
  layout.places.filter((place) => placeOf(place).building === building);

/** The buildings of a map, in the order of its places. */
export const buildingsOf = (layout: Layout): BuildingId[] => [
  ...new Set(layout.places.flatMap((place) => placeOf(place).building ?? [])),
];

const ALL_PLACES = new Set<string>(MAP_IDS.flatMap((id) => MAPS[id].layout.places));
/** Some map has it. */
export const isPlaceId = (value: string): value is PlaceId => ALL_PLACES.has(value);

/** A room, or a street with a car. */
export const isSearchable = (layout: Layout, place: PlaceId): boolean =>
  placeOf(place).building !== null || (isStreet(place) && layout.cars.includes(place));

/** Steps away from the entrances of the horde, whenever possible. */
const GATE_DISTANCE = 3;

/** Where the gate can be: stretches of street on the border, without a car, away from the horde. */
export function gatePlaces({ layout, entrances }: CityMap): StreetId[] {
  const free = layout.places.filter((place): place is StreetId => {
    const box = layout.areas[place];
    if (
      !box ||
      !isStreet(place) ||
      isCrossing(place) ||
      layout.cars.includes(place) ||
      entrances.includes(place)
    )
      return false;
    return borderSides(layout, box).length > 0;
  });
  const far = free.filter((place) => {
    const away = costs(layout, place, () => 1);
    return entrances.every((entrance) => (away.get(entrance) ?? Infinity) >= GATE_DISTANCE);
  });
  return far.length > 0 ? far : free;
}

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
export const neighbors = (layout: Layout, place: PlaceId): readonly PlaceId[] =>
  layout.neighbors[place] ?? [];

/** Which way `to` is from `from`, both neighbours: the border they share. */
export function sideOf(layout: Pick<Layout, "areas">, from: PlaceId, to: PlaceId): Side {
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

/** Cheapest cost from `from` to every place; the ones out of reach, or farther than `limit`, are missing. */
export function costs(
  layout: Layout,
  from: PlaceId,
  step: (a: PlaceId, b: PlaceId) => number,
  limit = Infinity,
): Map<PlaceId, number> {
  const best = new Map<PlaceId, number>([[from, 0]]);
  const queue: PlaceId[] = [from];
  for (let place = queue.shift(); place !== undefined; place = queue.shift()) {
    for (const next of neighbors(layout, place)) {
      const cost = (best.get(place) ?? 0) + step(place, next);
      if (cost <= limit && cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost);
        queue.push(next);
      }
    }
  }
  return best;
}

/** For survivors and shots: steps through free passages only. */
export const walkDistances = (
  layout: Layout,
  doors: readonly Door[],
  from: PlaceId,
  limit?: number,
): Map<PlaceId, number> =>
  costs(layout, from, (a, b) => (isPassable(doorBetween(doors, a, b)) ? 1 : Infinity), limit);

/** For zombies: doors cost more. */
export const zombieDistances = (
  layout: Layout,
  doors: readonly Door[],
  from: PlaceId,
): Map<PlaceId, number> => costs(layout, from, (a, b) => zombieStep(doorBetween(doors, a, b)));

/** Next place of the cheapest path of a zombie; ties go to the first of the layout. Null when already there. */
export function zombieNextStep(
  layout: Layout,
  doors: readonly Door[],
  from: PlaceId,
  to: PlaceId,
): PlaceId | null {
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

/** The way from a place to another by the sides of the map, doors or not, with equal steps in a row together. */
export function wayTo(layout: Layout, from: PlaceId, to: PlaceId): { side: Side; steps: number }[] {
  const left = costs(layout, to, () => 1);
  const way: { side: Side; steps: number }[] = [];
  for (let place = from; place !== to;) {
    const next = neighbors(layout, place).find(
      (n) => (left.get(n) ?? Infinity) < (left.get(place) ?? Infinity),
    );
    if (next === undefined) return way;
    const side = sideOf(layout, place, next);
    const last = way.at(-1);
    if (last?.side === side) last.steps++;
    else way.push({ side, steps: 1 });
    place = next;
  }
  return way;
}
