import {
  DESTINATION,
  PATH,
  STRETCHES,
  VIEWS,
  VIEW_PARTS,
  dishInfo,
  encounterInfo,
  type AwardId,
} from "./config";
import { plural } from "./text";
import type { Outcome, SeatInfo } from "./types";

/* Layout math of the TV. Every number is in the `em` of the arena (see host.tsx). */

export const ARENA_W = 100;
export const ARENA_H = 51;
export const MAP_W = ARENA_W;
export const MAP_H = 34.5;

const START_X = 6.5;
const STEP = 6.4;
/** Extra room on each side of the village and the inns, where everybody lines up. */
const WIDE_EXTRA = 3;
export const NODE_R = 2.6;
export const WIDE_R = 4.2;
/** Where the place the camera follows sits on the screen. */
const CAMERA_LEAD = 6.5;

export interface Spot {
  /** Middle of the feet. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const isWide = (position: number) => PATH[position]?.kind === "inn" || PATH[position]?.kind === "village";

const XS: readonly number[] = PATH.reduce<number[]>((xs, _, i) => {
  if (i === 0) return [START_X];
  const extra = isWide(i) || isWide(i - 1) ? WIDE_EXTRA : 0;
  return [...xs, (xs[i - 1] ?? 0) + STEP + extra];
}, []);

export const nodeX = (position: number): number => XS[Math.max(0, Math.min(DESTINATION, position))] ?? 0;
export const WORLD_W = nodeX(DESTINATION) + 10;
export const roadY = (x: number): number => 21 + 4 * Math.sin(x / 14);
export const nodeY = (position: number): number => roadY(nodeX(position));

/** Places drawn at a position: everybody fits at a wide stop; the others have 1 or 2. */
export function placeCount(position: number, doubles: boolean, players: number): number {
  if (isWide(position)) return players;
  return doubles && PATH[position]?.double ? 2 : 1;
}

/** Where a piece stands. Slot 0 is ahead, so it is drawn on the right. */
export function spotAt(position: number, slot: number, doubles: boolean, players: number): Spot {
  const wide = isWide(position);
  const count = placeCount(position, doubles, players);
  const size = wide ? { w: 2.4, h: 3.6, gap: 2.45 } : { w: 3.1, h: 4.2, gap: 3.2 };
  const index = Math.max(0, Math.min(count - 1, slot));
  return {
    x: nodeX(position) + ((count - 1) / 2 - index) * size.gap,
    y: nodeY(position) - (wide ? WIDE_R : NODE_R),
    w: size.w,
    h: size.h,
  };
}

/** Left edge of the visible window: the followed player and the stretch ahead stay on screen. */
export function cameraX(position: number): number {
  return Math.max(0, Math.min(WORLD_W - MAP_W, nodeX(position) - CAMERA_LEAD));
}

/** Where the walking piece is after `step` spaces. */
export function walkPosition(walk: { from: number; to: number }, step: number): number {
  return Math.max(walk.from, Math.min(walk.to, walk.from + step));
}

/** Spaces of each stretch, inn included: used by the journey mini map. */
export const STRETCH_ENDS: readonly number[] = STRETCHES.reduce<number[]>(
  (ends, stops) => [...ends, (ends[ends.length - 1] ?? 0) + stops.length + 1],
  [],
);
export const progress = (position: number): number => Math.max(0, Math.min(1, position / DESTINATION));

/** Order of play: furthest back first, then the highest slot. Who left goes last. */
export function playOrder(seats: readonly SeatInfo[]): SeatInfo[] {
  return [...seats].sort((a, b) => Number(a.removed) - Number(b.removed) || a.position - b.position || b.slot - a.slot);
}

export function finalRanking(seats: readonly SeatInfo[]): SeatInfo[] {
  return [...seats].sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.points - a.points);
}

export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function winnerTitle(seats: readonly SeatInfo[], nameOf: (id: string) => string): string {
  const winners = seats.filter((s) => s.place === 1).map((s) => nameOf(s.playerId));
  if (winners.length === 0) return "Fim da viagem";
  if (winners.length === 1) return `${winners[0]} venceu a viagem!`;
  return `Empate entre ${joinNames(winners)}!`;
}

export function headline(outcome: Outcome): string {
  const { kind, part } = outcome;
  switch (kind) {
    case "market":
      return outcome.itemIds.length ? `Levou ${plural(outcome.itemIds.length, "lembrança", "lembranças")}` : "Saiu sem comprar";
    case "rice":
      return "Ajudou na colheita";
    case "temple":
      return outcome.offered > 0 ? `Oferta de ${plural(outcome.offered, "moeda", "moedas")}` : "Visitou o santuário";
    case "spring":
      return "Banho nas águas quentes";
    case "encounter":
      return encounterInfo(outcome.encounterId ?? "")?.name ?? "Um encontro";
    case "inn":
      return outcome.dishId ? `Provou: ${dishInfo(outcome.dishId)?.name ?? "um prato"}` : "Não comeu desta vez";
    case "village":
      return "Começo da viagem";
    default:
      return part ? `Parte ${part.part} de ${VIEW_PARTS[part.view]} revelada` : "Apreciou a vista";
  }
}

const AWARD_UNITS: Readonly<Partial<Record<AwardId, readonly [string, string]>>> = {
  meals: ["moeda gasta", "moedas gastas"],
  springs: ["banho", "banhos"],
  encounters: ["encontro", "encontros"],
  souvenirs: ["lembrança", "lembranças"],
  temple: ["moeda oferecida", "moedas oferecidas"],
};
export function awardValue(id: AwardId, value: number): string {
  const unit = AWARD_UNITS[id];
  return unit ? plural(value, unit[0], unit[1]) : String(value);
}

export const finishedViews = (seat: SeatInfo) => VIEWS.filter((v) => seat.parts[v] >= VIEW_PARTS[v]);
