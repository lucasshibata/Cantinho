import type { CSSProperties } from "react";
import { BOARD, PROPERTIES, type Deck, type Group, type Property, type Space } from "./board";
import type { CardTone } from "./cards";
import { HOTEL, TOKENS } from "./constants";
import { PAPER, TABLE } from "./theme";
import type { GameEvent, HostView, SeatInfo } from "./types";

/*
 * Art of Magnatas (`apps/web/public/magnatas/`), cut out from the sheets the user generated.
 * Names, prices and amounts never come from the art.
 */

const url = (name: string) => `/magnatas/${name}.webp`;

const COLOR: Readonly<Record<Group, string>> = {
  brown: "marrom",
  cyan: "ciano",
  pink: "rosa",
  orange: "laranja",
  red: "vermelho",
  yellow: "amarelo",
  green: "verde",
  blue: "azul",
};

export const ART = {
  start: url("casas/inicio"),
  jail: url("casas/detencao"),
  arrest: url("casas/prisao"),
  parking: url("casas/praca"),
  incomeTax: url("casas/imposto"),
  luxuryTax: url("casas/luxo"),
  manchete: url("casas/manchete"),
  envelope: url("casas/envelope"),
  house: url("objetos/casa"),
  hotel: url("objetos/hotel"),
  key: url("objetos/chave"),
  mortgage: url("objetos/hipoteca"),
  gavel: url("objetos/martelo"),
  deal: url("objetos/acordo"),
  pot: url("objetos/premio"),
  money: url("objetos/dinheiro"),
  coins: url("objetos/moedas"),
  smoke: url("objetos/fumaca"),
  broke: url("objetos/cofrinho"),
  confetti: url("objetos/confete"),
  hourglass: url("objetos/ampulheta"),
  trophy: url("objetos/trofeu"),
  crown: url("objetos/coroa"),
  bank: url("cartas/banco"),
  scenery: url("cenario"),
  phoneScenery: url("cenario-celular"),
} as const;

/** Pictures of the buttons of the phone. */
export const ICON = {
  roll: url("icones/dados"),
  again: url("icones/dados-de-novo"),
  end: url("icones/fim-do-turno"),
  buy: url("icones/comprar"),
  refuse: url("icones/recusar"),
  trade: url("icones/trocar"),
  build: url("icones/construir"),
  sell: url("icones/vender"),
  mortgage: url("icones/hipotecar"),
  redeem: url("icones/quitar"),
  bail: url("icones/fianca"),
  debt: url("icones/divida"),
  bid1: url("icones/lance-1"),
  bid2: url("icones/lance-2"),
  bid3: url("icones/lance-3"),
  auction: url("icones/leilao"),
  yes: url("icones/sim"),
  no: url("icones/nao"),
  board: url("icones/tabuleiro"),
  properties: url("icones/propriedades"),
  players: url("icones/jogadores"),
  counter: url("icones/contraproposta"),
  quit: url("icones/desistir"),
  tv: url("icones/tv"),
} as const;

/**
 * Piece of a player. The pedestal comes in light gray and `base` is its mask, to paint it with the
 * color of the player (`Token`, `look.tsx`). All in the same 244x260 box.
 */
export const tokenArt = (token: number): { piece: string; base: string } => {
  const { id } = TOKENS[token] ?? TOKENS[0];
  return { piece: url(`pecas/${id}`), base: url(`pecas/${id}-base`) };
};

/** Face of the die: 1 is a ruby, the others are emeralds. */
export const dieArt = (value: number): string => url(`dado/${value}`);

/** In the order of the properties on the board (`PROPERTIES`). */
const COMPANY_ART = {
  terminal: ["trem", "bonde", "onibus", "balsa"],
  utility: ["energia", "agua", "gas", "telefone"],
} as const;

const companyArt = (company: Property & { kind: keyof typeof COMPANY_ART }): string => {
  const index = PROPERTIES.filter((p) => p.kind === company.kind).findIndex((p) => p.id === company.id);
  return url(`casas/${COMPANY_ART[company.kind][index] ?? COMPANY_ART[company.kind][0]}`);
};

/** Drawing of a property. The streets of a set share one (all in the same 191x192 box). */
export const propertyArt = (property: Property): string =>
  property.kind === "lot" ? url(`ruas/${COLOR[property.group]}-${property.set}`) : companyArt({ ...property, kind: property.kind });

/** Picture that fills a street or a corner of the board; streets come with the color strip at the top. */
export function groundArt(space: Space): string | null {
  switch (space.kind) {
    case "lot":
      return url(`fundos/${COLOR[space.group]}`);
    case "start":
      return url("fundos/inicio");
    case "jail":
      return url("fundos/detencao");
    case "parking":
      return url("fundos/praca");
    case "arrest":
      return url("fundos/prisao");
    default:
      return null;
  }
}

/** Icon inside the space on the board. Null where the ground already is the drawing. */
export function spaceArt(space: Space): string | null {
  switch (space.kind) {
    case "lot":
    case "start":
    case "jail":
    case "parking":
    case "arrest":
      return null;
    case "terminal":
    case "utility":
      return propertyArt(space);
    case "tax":
      return space.name === "Taxa de Luxo" ? ART.luxuryTax : ART.incomeTax;
    case "card":
      return ART[space.deck];
  }
}

const card = (name: string) => url(`cartas/${name}`);
/** Same order as `DECKS`. */
const CARD_ART: Readonly<Record<Deck, readonly string[]>> = {
  manchete: [
    ...["feriado", "estreia", "vista", "baldeacao", "interditada", "fiscal"].map(card),
    ART.key,
    ...["reforma", "startup", "multa", "festival", "acoes"].map(card),
  ],
  envelope: [
    ...["heranca", "banco", "dentista", "escola", "aniversario", "restituicao", "bolo"].map(card),
    ART.key,
    ...["fiscal", "telhado", "garagem", "feriado"].map(card),
  ],
};
export const cardArt = (deck: Deck, index: number): string => CARD_ART[deck][index] ?? ART[deck];
export const deckBack = (deck: Deck): string => url(`molduras/verso-${deck}`);

export const medalArt = (place: number | null): string | null =>
  place !== null && place >= 1 && place <= 3 ? url(`objetos/medalha-${place}`) : null;

/** The capybara: ten poses in the same box (183x203), so changing the `src` never makes it jump. */
export const POSES = ["acena", "aponta", "comemora", "joinha", "rica", "susto", "triste", "martelo", "dorme", "campea"] as const;
export type Pose = (typeof POSES)[number];
export const mascotArt = (pose: Pose): string => url(`capivara/${pose}`);

/**
 * 9-slice frame: the corners keep their shape, the middle stretches. The drawn frame (`size`) may be
 * wider than the room taken from the content (`inset`), because the corners are bigger than the rim.
 * `color` keeps the texts readable until the picture arrives.
 */
function frame(src: string, slice: number | string, size: string, inset: string, color: string): CSSProperties {
  return {
    backgroundColor: color,
    backgroundClip: "padding-box",
    borderRadius: size,
    borderStyle: "solid",
    borderColor: "transparent",
    borderWidth: inset,
    borderImageSource: `url(${src})`,
    borderImageSlice: `${slice} fill`,
    borderImageWidth: size,
    borderImageRepeat: "stretch",
  };
}
const FRAME = {
  bad: url("molduras/carta-vermelha"),
  good: url("molduras/carta-azul"),
  move: url("molduras/carta-roxa"),
  deed: url("molduras/escritura"),
  panel: url("molduras/painel"),
  button: url("molduras/botao"),
  pressed: url("molduras/botao-apertado"),
  refuse: url("molduras/botao-recusar"),
  blue: url("molduras/botao-azul"),
  bid: url("molduras/botao-lance"),
  violet: url("molduras/botao-roxo"),
  off: url("molduras/botao-apagado"),
  tab: url("molduras/aba"),
  tabOn: url("molduras/aba-ativa"),
  header: url("molduras/cabecalho"),
  row: url("molduras/linha"),
  note: url("molduras/papel"),
  dialog: url("molduras/janela"),
} as const;
const TONE_COLOR: Readonly<Record<CardTone, string>> = { bad: "#8b1214", good: "#1c3a8a", move: "#4c1b93" };
export const cardFrame = (tone: CardTone, size: string, inset: string) => frame(FRAME[tone], 34, size, inset, TONE_COLOR[tone]);
export const deedFrame = (size: string, inset: string) => frame(FRAME.deed, 62, size, inset, PAPER);
export const panelFrame = (size: string, inset: string) => frame(FRAME.panel, 50, size, inset, TABLE);

/** Frames of the spaces of the board that are not streets nor corners. */
const SPACE_FRAME = {
  terminal: { src: url("fundos/terminal"), slice: 42, color: "#dfe7ef" },
  utility: { src: url("fundos/servico"), slice: 39, color: "#f3f0fd" },
  manchete: { src: url("fundos/manchete"), slice: 34, color: "#faf6ee" },
  envelope: { src: url("fundos/envelope"), slice: 26, color: "#fffcf4" },
  tax: { src: url("fundos/imposto"), slice: 37, color: "#e8fbf0" },
  mortgaged: { src: url("fundos/hipotecada"), slice: 41, color: "#b8b0a0" },
} as const;
export function spaceFrame(space: Space, mortgaged: boolean, size: string): CSSProperties | null {
  if (groundArt(space)) return null;
  const { src, slice, color } = SPACE_FRAME[mortgaged ? "mortgaged" : space.kind === "card" ? space.deck : (space.kind as "terminal" | "utility" | "tax")];
  return { ...frame(src, slice, size, "0px", color), borderRadius: 0 };
}

const BUTTON = {
  green: { src: FRAME.button, slice: 26, color: "#1a7a3a" },
  red: { src: FRAME.refuse, slice: 22, color: "#96191c" },
  blue: { src: FRAME.blue, slice: 22, color: "#1c4bd3" },
  amber: { src: FRAME.bid, slice: 22, color: "#d77a08" },
  violet: { src: FRAME.violet, slice: 22, color: "#5a1fb0" },
  gray: { src: FRAME.off, slice: 22, color: "#69717d" },
} as const;
export type ButtonColor = keyof typeof BUTTON;
export const buttonFrame = (color: ButtonColor, size: string, inset: string) =>
  frame(BUTTON[color].src, BUTTON[color].slice, size, inset, BUTTON[color].color);
/** Swaps the picture of a green button while the finger is on it (over the inline style). */
export const PRESSED_CLASS = "active:[border-image-source:url(/magnatas/molduras/botao-apertado.webp)]!";
/** Open at the bottom, so that side is only a thin rim. */
export const tabFrame = (on: boolean): CSSProperties => ({
  ...frame(on ? FRAME.tabOn : FRAME.tab, "26 26 8 26", "13px 13px 4px", "4px", on ? "#f8a714" : "#7a4a2b"),
  borderRadius: "13px 13px 0 0",
});
export const headerFrame = () => frame(FRAME.header, 28, "16px", "5px", "#10583a");
export const rowFrame = () => frame(FRAME.row, 14, "8px", "4px", "#1b2738");
export const noteFrame = () => frame(FRAME.note, 48, "20px", "5px", "#f5efd9");
export const dialogFrame = () => frame(FRAME.dialog, 34, "26px", "15px", "#0d5136");

export const ALL_ART: readonly string[] = [
  ...new Set([
    // The frames first: they hold the texts.
    ...Object.values(FRAME),
    ...BOARD.flatMap((space) => groundArt(space) ?? []),
    ...Object.values(SPACE_FRAME).map((f) => f.src),
    ...Object.values(ART),
    ...Object.values(ICON),
    ...[1, 2, 3, 4, 5, 6].map(dieArt),
    ...TOKENS.flatMap((_, i) => Object.values(tokenArt(i))),
    ...PROPERTIES.map(propertyArt),
    ...Object.values(CARD_ART).flat(),
    ...(["manchete", "envelope"] as const).map(deckBack),
    ...[1, 2, 3].flatMap((place) => medalArt(place) ?? []),
    ...POSES.map(mascotArt),
  ]),
];

const propertyById = (id: number): string | null => {
  const property = PROPERTIES.find((p) => p.id === id);
  return property ? propertyArt(property) : null;
};

/** Drawing beside the last thing that happened. Null = nothing worth a picture. */
export function eventArt(event: GameEvent | undefined): string | null {
  switch (event?.type) {
    case "salary":
      return ART.start;
    case "bought":
    case "unsold":
      return propertyById(event.property);
    case "paid":
      return event.reason === "tax" || event.toIds.length === 0 ? ART.incomeTax : ART.money;
    case "received":
      return ART.coins;
    case "pot":
      return ART.pot;
    case "card":
      return deckBack(event.deck);
    case "arrested":
      return ART.arrest;
    case "no_double":
      return ART.jail;
    case "freed":
      return ART.key;
    case "built":
      return event.level >= HOTEL ? ART.hotel : ART.house;
    case "sold":
      return ART.smoke;
    case "mortgaged":
    case "redeemed":
      return ART.mortgage;
    case "traded":
      return ART.deal;
    case "bankrupt":
      return ART.broke;
    case "last_round":
      return ART.hourglass;
    default:
      return null;
  }
}

const EVENT_POSE: Partial<Record<GameEvent["type"], Pose>> = {
  salary: "rica",
  received: "rica",
  pot: "rica",
  bought: "comemora",
  built: "comemora",
  freed: "comemora",
  traded: "joinha",
  redeemed: "joinha",
  arrested: "susto",
  last_round: "susto",
  paid: "triste",
  no_double: "triste",
  mortgaged: "triste",
  sold: "triste",
  bankrupt: "triste",
  quit: "triste",
};

/** What the capybara does beside the board. `absent`: who has to decide lost the connection. */
export function poseFor(phase: HostView["phase"], latest: GameEvent | undefined, absent: boolean): Pose {
  if (absent) return "dorme";
  if (phase === "auction") return "martelo";
  if (phase === "debt") return "susto";
  if (phase === "buy") return "aponta";
  return (latest && EVENT_POSE[latest.type]) ?? "acena";
}

/** On the phone, at the end. */
export function finalPose(place: number | null | undefined, out: SeatInfo["out"]): Pose {
  if (place === 1) return "campea";
  return out ? "triste" : "joinha";
}
