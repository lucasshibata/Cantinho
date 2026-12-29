export const GROUPS = ["brown", "cyan", "pink", "orange", "red", "yellow", "green", "blue"] as const;
export type Group = (typeof GROUPS)[number];
export type Deck = "manchete" | "envelope";

interface Base {
  /** Identity of the space, 0 to 39: its position on the unshuffled board (see `spaceOn`). */
  id: number;
  name: string;
}
export interface Lot extends Base {
  kind: "lot";
  group: Group;
  price: number;
}
export interface Company extends Base {
  kind: "terminal" | "utility";
  price: number;
}
export type Property = Lot | Company;
export type Space =
  | Property
  | (Base & { kind: "start" | "jail" | "parking" | "arrest" })
  | (Base & { kind: "card"; deck: Deck })
  | (Base & { kind: "tax"; amount: number });

type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;
type Draft = WithoutId<Space>;
const lot = (name: string, group: Group, price: number): Draft => ({ kind: "lot", name, group, price });
const terminal = (name: string): Draft => ({ kind: "terminal", name, price: 200 });
const utility = (name: string): Draft => ({ kind: "utility", name, price: 150 });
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

/** By id: clockwise from "Início" when the board is not shuffled. */
export const BOARD: readonly Space[] = DRAFTS.map((space, id): Space => ({ ...space, id }));
export const BOARD_SIZE = BOARD.length;
export const START = 0;
export const JAIL = 10;

export const isProperty = (space: Space): space is Property => "price" in space;
export const PROPERTIES: readonly Property[] = BOARD.filter(isProperty);

export function spaceAt(id: number): Space {
  const space = BOARD[id];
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

/** The property and its siblings: same color, all terminals or both utilities. */
export function siblings(id: number): readonly Property[] {
  const property = propertyAt(id);
  return PROPERTIES.filter((p) =>
    property.kind === "lot" ? p.kind === "lot" && p.group === property.group : p.kind === property.kind,
  );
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

/** Shuffles every space but the corners. */
export function shuffledLayout(random: () => number): number[] {
  const loose = STANDARD_LAYOUT.filter((id) => id % 10 !== 0);
  for (let i = loose.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [loose[i], loose[j]] = [loose[j] as number, loose[i] as number];
  }
  return STANDARD_LAYOUT.map((id) => (id % 10 === 0 ? id : (loose.shift() as number)));
}

/** The space at a position of this match's board. */
export const spaceOn = (layout: readonly number[], position: number): Space => spaceAt(layout[position] ?? position);

/** Position of the next terminal ahead. */
export function nextTerminal(layout: readonly number[], from: number): number {
  return pathFrom(from, BOARD_SIZE).find((at) => spaceOn(layout, at).kind === "terminal") ?? from;
}
