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
} as const;

/** One drawing per order, named after its id in `cards.ts`. */
export function orderArt(orderId: string): string {
  return url(`encomendas/${orderId}`);
}
