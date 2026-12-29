export const GROUPS = ["brown", "cyan", "pink", "orange", "red", "yellow", "green", "blue"] as const;
export type Group = (typeof GROUPS)[number];
export type Deck = "manchete" | "envelope";

interface Base {
  /** 0 to 39 is the position on the standard board (see `spaceOn`); 40 on are the alternative properties. */
  id: number;
  name: string;
}
export interface Lot extends Base {
  kind: "lot";
  group: Group;
  price: number;
  /** Which set of its color it belongs to. Only one set of each color is in a match. */
  set: number;
}
export interface Company extends Base {
  kind: "terminal" | "utility";
  price: number;
  set: number;
}
export type Property = Lot | Company;
export type Space =
  | Property
  | (Base & { kind: "start" | "jail" | "parking" | "arrest" })
  | (Base & { kind: "card"; deck: Deck })
  | (Base & { kind: "tax"; amount: number });

type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;
type Draft = WithoutId<Space>;
const lot = (name: string, group: Group, price: number, set = 0): Draft => ({ kind: "lot", name, group, price, set });
const terminal = (name: string): Draft => ({ kind: "terminal", name, price: 200, set: 0 });
const utility = (name: string, set = 0): Draft => ({ kind: "utility", name, price: 150, set });
const envelope: Draft = { kind: "card", name: "Envelope", deck: "envelope" };
const manchete: Draft = { kind: "card", name: "Manchete", deck: "manchete" };

const DRAFTS: readonly Draft[] = [
  { kind: "start", name: "Início" },
  lot("Beco do Lampião", "brown", 60),
  envelope,
  lot("Ladeira do Sabão", "brown", 80),
  { kind: "tax", name: "Imposto de Renda", amount: 200 },
  terminal("Terminal Norte"),
  lot("Rua das Pipas", "cyan", 100),
  lot("Rua do Coreto", "cyan", 100),
  manchete,
  lot("Travessa do Realejo", "cyan", 120),
  { kind: "jail", name: "Detenção / Visita" },
  lot("Praça do Chafariz", "pink", 140),
  utility("Companhia de Energia"),
  lot("Rua dos Alfaiates", "pink", 140),
  lot("Largo do Relógio", "pink", 160),
  terminal("Terminal Leste"),
  lot("Avenida das Mangueiras", "orange", 180),
  envelope,
  lot("Rua do Mercado Velho", "orange", 180),
  lot("Avenida dos Ipês", "orange", 200),
  { kind: "parking", name: "Praça Livre" },
  lot("Rua do Teatro", "red", 220),
  lot("Rua dos Músicos", "red", 220),
  manchete,
  lot("Avenida do Cinema", "red", 240),
  terminal("Terminal Sul"),
  lot("Alameda do Farol", "yellow", 260),
  utility("Companhia de Água"),
  lot("Alameda das Gaivotas", "yellow", 260),
  lot("Orla do Sol", "yellow", 280),
  { kind: "arrest", name: "Vá para a Detenção" },
  lot("Jardim das Araucárias", "green", 300),
  lot("Jardim do Lago", "green", 300),
  envelope,
  lot("Parque dos Vinhedos", "green", 320),
  terminal("Terminal Oeste"),
  manchete,
  lot("Mirante da Serra", "blue", 360),
  { kind: "tax", name: "Taxa de Luxo", amount: 100 },
  lot("Torre do Horizonte", "blue", 400),
];

/**
 * The other sets of each color. A set costs and charges the same as the one on the standard board,
 * so its names come in the same order of price.
 */
const MORE_LOTS: Readonly<Record<Group, readonly (readonly string[])[]>> = {
  brown: [
    ["Viela dos Gatos", "Beco da Goiabada"],
    ["Rua do Tijolo", "Travessa do Carvão"],
  ],
  cyan: [
    ["Rua da Concha", "Rua do Siri", "Travessa da Maré"],
    ["Rua do Balão", "Rua do Pião", "Travessa da Peteca"],
  ],
  pink: [
    ["Rua do Brigadeiro", "Rua da Cocada", "Largo do Quindim"],
    ["Rua das Rosas", "Rua das Violetas", "Largo da Primavera"],
  ],
  orange: [
    ["Rua das Pitangas", "Rua dos Cajueiros", "Avenida do Pomar"],
    ["Rua da Fogueira", "Rua do Forró", "Avenida da Sanfona"],
  ],
  red: [
    ["Rua do Estádio", "Rua da Torcida", "Avenida da Taça"],
    ["Rua do Circo", "Rua dos Palhaços", "Avenida do Picadeiro"],
  ],
  yellow: [
    ["Alameda do Trigal", "Alameda dos Girassóis", "Mirante da Colina"],
    ["Alameda das Dunas", "Alameda dos Coqueiros", "Praia do Coral"],
  ],
  green: [
    ["Bosque das Corujas", "Bosque dos Pinheiros", "Parque da Cachoeira"],
    ["Jardim das Orquídeas", "Jardim dos Colibris", "Parque das Capivaras"],
  ],
  blue: [
    ["Marina dos Veleiros", "Palácio do Porto"],
    ["Colina das Estrelas", "Torre da Lua"],
  ],
};
const MORE_UTILITIES: readonly (readonly string[])[] = [["Companhia de Gás", "Companhia de Telefone"]];

/** By id: clockwise from "Início" when the board is not shuffled. */
export const BOARD: readonly Space[] = DRAFTS.map((space, id): Space => ({ ...space, id }));
export const BOARD_SIZE = BOARD.length;
/** Between two corners. */
const SIDE_SPACES = BOARD_SIZE / 4 - 1;
export const START = 0;
export const JAIL = 10;

export const isProperty = (space: Space): space is Property => "price" in space;

const pricesOf = (group: Group): number[] =>
  DRAFTS.flatMap((d) => (d.kind === "lot" && d.group === group ? [d.price] : []));
const EXTRAS: readonly Draft[] = [
  ...GROUPS.flatMap((group) => {
    const prices = pricesOf(group);
    return MORE_LOTS[group].flatMap((names, s) => names.map((name, i) => lot(name, group, prices[i] ?? 0, s + 1)));
  }),
  ...MORE_UTILITIES.flatMap((names, s) => names.map((name) => utility(name, s + 1))),
];

/** Every space that exists, by id. A match uses 40 of them. */
const SPACES: readonly Space[] = [...BOARD, ...EXTRAS.map((space, i): Space => ({ ...space, id: BOARD_SIZE + i }))];
/** All the sets. The ones of a match are in its layout. */
export const PROPERTIES: readonly Property[] = SPACES.filter(isProperty);

export function spaceAt(id: number): Space {
  const space = SPACES[id];
  if (!space) throw new Error(`no space ${id}`);
  return space;
}

export function propertyAt(id: number): Property {
  const space = spaceAt(id);
  if (!isProperty(space)) throw new Error(`space ${id} is not a property`);
  return space;
}

const HOUSE_COST: Readonly<Record<Group, number>> = {
  brown: 50,
  cyan: 50,
  pink: 100,
  orange: 100,
  red: 150,
  yellow: 150,
  green: 200,
  blue: 200,
};

/** Cost of each level (a house, or 4 houses into a hotel). 0 for terminals and utilities. */
export function levelCost(id: number): number {
  const property = propertyAt(id);
  return property.kind === "lot" ? HOUSE_COST[property.group] : 0;
}

/** Properties of one type take turns: a match has one set of each. */
const typeKey = (p: Property): string => (p.kind === "lot" ? p.group : p.kind);

// Computed once: the rules ask for it all the time.
const SIBLINGS: ReadonlyMap<number, readonly Property[]> = new Map(
  PROPERTIES.map((property) => [
    property.id,
    PROPERTIES.filter((p) => p.set === property.set && typeKey(p) === typeKey(property)),
  ]),
);

/** The property and its siblings: same set of a color, all terminals or both utilities. */
export function siblings(id: number): readonly Property[] {
  return SIBLINGS.get(id) ?? [propertyAt(id)];
}

export const mortgageValue = (id: number): number => propertyAt(id).price / 2;
/** Mortgage plus 10%, rounded up (in integers: `half * 1.1` is not exact). */
export const redeemCost = (id: number): number => mortgageValue(id) + Math.ceil(mortgageValue(id) / 10);

/** Spaces stepped on, the last one included. Negative steps walk back. */
export function pathFrom(from: number, steps: number): number[] {
  const direction = Math.sign(steps);
  return Array.from(
    { length: Math.abs(steps) },
    (_, i) => (from + direction * (i + 1) + BOARD_SIZE * 2) % BOARD_SIZE,
  );
}

/** Forward distance (a whole lap when already there). */
export const stepsTo = (from: number, to: number): number => (to - from + BOARD_SIZE) % BOARD_SIZE || BOARD_SIZE;

/** Space id at each position. The corners never move. */
export const STANDARD_LAYOUT: readonly number[] = BOARD.map((space) => space.id);

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j] as T, list[i] as T];
  }
  return list;
}

/** One of the sets of a color (or of the utilities), chosen at random. */
function drawSet(type: string, random: () => number): number[] {
  const all = PROPERTIES.filter((p) => typeKey(p) === type);
  const set = Math.floor(random() * (Math.max(...all.map((p) => p.set)) + 1));
  return all.filter((p) => p.set === set).map((p) => p.id);
}

/**
 * A new board: one set of each color, two colors and a terminal on each side. The other spaces fall
 * in different gaps, so at most one comes between two neighbors of a color. The corners never move.
 */
export function shuffledLayout(random: () => number): number[] {
  const colors = shuffled(GROUPS, random).map((group) => shuffled(drawSet(group, random), random));
  const idsOf = (...kinds: Space["kind"][]) => BOARD.filter((s) => kinds.includes(s.kind)).map((s) => s.id);
  const terminals = shuffled(idsOf("terminal"), random);
  const others = shuffled([...drawSet("utility", random), ...idsOf("card", "tax")], random);
  return [0, 1, 2, 3].flatMap((side) => {
    const lots = [...(colors[side * 2] ?? []), ...(colors[side * 2 + 1] ?? [])];
    const terminal = terminals[side] as number;
    const fillers = shuffled([terminal, ...others.splice(0, SIDE_SPACES - lots.length - 1)], random);
    const gaps = new Set(shuffled([...lots.keys(), lots.length], random).slice(0, fillers.length));
    const spaces = [...lots.keys(), lots.length].flatMap((i) => [
      ...(gaps.has(i) ? [fillers.pop() as number] : []),
      ...lots.slice(i, i + 1),
    ]);
    return [side * (SIDE_SPACES + 1), ...spaces];
  });
}

/** Position of the most expensive property of a color. */
export function dearestOf(layout: readonly number[], group: Group): number {
  const prices = layout.map((id) => {
    const space = spaceAt(id);
    return space.kind === "lot" && space.group === group ? space.price : 0;
  });
  return prices.indexOf(Math.max(...prices));
}

/** The space at a position of this match's board. */
export const spaceOn = (layout: readonly number[], position: number): Space => spaceAt(layout[position] ?? position);

/** Position of the next terminal ahead. */
export function nextTerminal(layout: readonly number[], from: number): number {
  return pathFrom(from, BOARD_SIZE).find((at) => spaceOn(layout, at).kind === "terminal") ?? from;
}
