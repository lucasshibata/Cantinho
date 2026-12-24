import { bundle } from "./bundle";
import { INVENTION_COPIES } from "./constants";
import type { Bundle, InventionCard, InventionKind, OrderCard } from "./types";

function order(id: string, name: string, prestige: 1 | 2 | 3, cost: Partial<Bundle>): OrderCard {
  return { id, name, prestige, cost: bundle(cost) };
}

/** 24 orders: 8 worth 1 (3 resources), 10 worth 2 (4 or 5) and 6 worth 3 (6). */
export const ORDERS: readonly OrderCard[] = [
  order("pipa", "Pipa de estreia", 1, { cloth: 2, seeds: 1 }),
  order("lamparina", "Lamparina de varanda", 1, { copper: 1, glass: 2 }),
  order("sino", "Sino de porta", 1, { copper: 2, amber: 1 }),
  order("canteiro", "Canteiro suspenso", 1, { seeds: 2, glass: 1 }),
  order("rede", "Rede de descanso", 1, { cloth: 2, copper: 1 }),
  order("colar", "Colar da neblina", 1, { glass: 1, amber: 1, cloth: 1 }),
  order("cha", "Chá das alturas", 1, { seeds: 2, copper: 1 }),
  order("bandeirola", "Bandeirolas da vila", 1, { cloth: 1, seeds: 1, glass: 1 }),
  order("guarda-sol", "Guarda-sol gigante", 2, { cloth: 3, copper: 1 }),
  order("luneta", "Luneta de bolso", 2, { copper: 2, glass: 2 }),
  order("estufa", "Estufa portátil", 2, { seeds: 2, glass: 2 }),
  order("caixinha", "Caixinha de música", 2, { copper: 2, amber: 1, cloth: 1 }),
  order("fantasia", "Fantasia de carnaval", 2, { cloth: 3, amber: 1, seeds: 1 }),
  order("mosaico", "Mosaico da praça", 2, { glass: 3, copper: 1, seeds: 1 }),
  order("perfume", "Perfume de nuvem", 2, { seeds: 3, glass: 1, amber: 1 }),
  order("bussola", "Bússola teimosa", 2, { copper: 2, glass: 1, amber: 1 }),
  order("cortina", "Cortina do teatro", 2, { cloth: 3, copper: 1, seeds: 1 }),
  order("pomar", "Pomar na corda", 2, { seeds: 3, cloth: 1, copper: 1 }),
  order("balao", "Balão da prefeita", 3, { cloth: 3, copper: 2, seeds: 1 }),
  order("relogio", "Relógio da torre", 3, { copper: 3, glass: 2, amber: 1 }),
  order("farol", "Farol das ilhotas", 3, { glass: 3, amber: 2, copper: 1 }),
  order("banquete", "Banquete do solstício", 3, { seeds: 3, cloth: 2, glass: 1 }),
  order("carrossel", "Carrossel voador", 3, { cloth: 2, copper: 2, glass: 1, amber: 1 }),
  order("jardim", "Jardim do entardecer", 3, { seeds: 3, glass: 2, amber: 1 }),
];

export const INVENTION_KINDS: readonly InventionKind[] = [
  "bellows",
  "rope",
  "seal",
  "vane",
  "voucher",
];

/** 20 cards: 5 kinds, INVENTION_COPIES of each. */
export const INVENTIONS: readonly InventionCard[] = INVENTION_KINDS.flatMap((kind) =>
  Array.from({ length: INVENTION_COPIES }, (_, i) => ({ id: `${kind}-${i + 1}`, kind })),
);
