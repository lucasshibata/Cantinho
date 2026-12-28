import { ORDERS } from "./cards";
import type { Emblem } from "./texts";
import type { BaseKind, InventionKind, Resource } from "./types";

/*
 * Art of Ventania (`apps/web/public/ventania/`), cut out from the sheets the user generated.
 * Letters, numbers and texts never come from the art: the code writes on top.
 */

const url = (name: string) => `/ventania/${name}.webp`;

export const SKY_ART = url("cenario");

/** The five isles and the lair share one box, so any of them fits the same place on the map. */
export const ISLE_ART: Readonly<Record<Resource, string>> = {
  cloth: url("mapa/ilha-tecido"),
  copper: url("mapa/ilha-cobre"),
  seeds: url("mapa/ilha-sementes"),
  glass: url("mapa/ilha-vidro"),
  amber: url("mapa/ilha-ambar"),
};
export const LAIR_ART = url("mapa/caverna");
export const ISLE_RATIO = 234 / 248;

export const CLOUD_ART = url("mapa/nuvem");
/** Neutral white puff: the map tints it with the player's color. */
export const PUFF_ART = url("mapa/ponte");
export const TOKEN_ART = url("mapa/ficha");

export const BASE_ART: Readonly<Record<BaseKind, string>> = {
  outpost: url("mapa/posto"),
  village: url("mapa/vila"),
  citadel: url("mapa/cidadela"),
};

export const RESOURCE_ART: Readonly<Record<Resource, string>> = {
  cloth: url("recursos/tecido"),
  copper: url("recursos/cobre"),
  seeds: url("recursos/sementes"),
  glass: url("recursos/vidro"),
  amber: url("recursos/ambar"),
};

export const EMBLEM_ART: Readonly<Record<Emblem, string>> = {
  kite: url("guildas/pipa"),
  bell: url("guildas/sino"),
  moon: url("guildas/lua"),
  leaf: url("guildas/folha"),
  key: url("guildas/chave"),
  star: url("guildas/estrela"),
};

export const INVENTION_ART: Readonly<Record<InventionKind, string>> = {
  bellows: url("inventos/fole"),
  rope: url("inventos/novelo"),
  seal: url("inventos/selo"),
  flute: url("inventos/flauta"),
  voucher: url("inventos/vale"),
};

export const OBJECT_ART = {
  prestige: url("objetos/prestigio"),
  order: url("objetos/encomenda"),
  bank: url("objetos/banco"),
  invention: url("objetos/invento"),
  trophy: url("objetos/trofeu"),
  trade: url("objetos/troca"),
  clock: url("objetos/relogio"),
  backpack: url("objetos/mochila"),
  balloon: url("objetos/balao"),
  airship: url("objetos/dirigivel"),
  windCloud: url("objetos/vento"),
} as const;

/** The Guardian of the Skies: one pose per situation; `head` is for icons next to a text. */
export const GUARDIAN_ART = {
  alert: url("guardiao/alerta"),
  asleep: url("guardiao/dorme"),
  roar: url("guardiao/ruge"),
  flying: url("guardiao/voa"),
  stealing: url("guardiao/rouba"),
  tribute: url("guardiao/tributo"),
  head: url("guardiao/cabeca"),
} as const;
export type GuardianPose = keyof typeof GUARDIAN_ART;

/** Frames in 9 slices (see `frameStyle` in `look.tsx`). */
export const FRAME_ART = {
  paper: url("molduras/painel"),
  night: url("molduras/painel-escuro"),
  gold: url("molduras/painel-ouro"),
  buttonGold: url("molduras/botao-ouro"),
  buttonGreen: url("molduras/botao-verde"),
  buttonNight: url("molduras/botao-escuro"),
} as const;

/** Faces of the dice, from "1" to "6". */
export function dieArt(value: number): string {
  return url(`dados/${value}`);
}

/** One drawing per order, named after its id in `cards.ts`. */
export function orderArt(orderId: string): string {
  return url(`encomendas/${orderId}`);
}

/** Every picture of the game, to load ahead of time. */
export const ALL_ART: readonly string[] = [
  SKY_ART,
  LAIR_ART,
  CLOUD_ART,
  PUFF_ART,
  TOKEN_ART,
  ...[
    ISLE_ART,
    BASE_ART,
    RESOURCE_ART,
    EMBLEM_ART,
    INVENTION_ART,
    OBJECT_ART,
    GUARDIAN_ART,
    FRAME_ART,
  ].flatMap((group) => Object.values(group)),
  ...[1, 2, 3, 4, 5, 6].map(dieArt),
  ...ORDERS.map((order) => orderArt(order.id)),
];
