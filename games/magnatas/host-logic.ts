import { BOARD_SIZE, PROPERTIES, levelCost, mortgageValue, propertyAt, siblings } from "./board";
import { GROUP_RENT_PERCENT, HOTEL, LOT_RENT_PERCENT, TERMINAL_RENT, UTILITY_FACTOR } from "./constants";
import { money } from "./text";
import type { LogEntry, Phase, PropertyInfo } from "./types";

/* Pure helpers of the TV screen. All board measures are percentages of the board WIDTH. */

/** Width over height. Wide, so the names have room. */
export const BOARD_ASPECT = 1.57;
export const BOARD_HEIGHT = 100 / BOARD_ASPECT;
export const CORNER_W = 15;
export const CORNER_H = 10.2;
const CELL_W = (100 - 2 * CORNER_W) / 9;
const CELL_H = (BOARD_HEIGHT - 2 * CORNER_H) / 9;

export type Side = "left" | "top" | "right" | "bottom" | "corner";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: Side;
}

const offset = (index: number, corner: number, cell: number): number => (index === 0 ? 0 : corner + (index - 1) * cell);
const length = (index: number, corner: number, cell: number): number => (index % 10 === 0 ? corner : cell);

/** "Início" at the bottom left, then clockwise. */
export function spaceRect(position: number): Rect {
  const i = ((position % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  const [col, row] = i <= 10 ? [0, 10 - i] : i <= 20 ? [i - 10, 0] : i <= 30 ? [10, i - 20] : [40 - i, 10];
  const side: Side = i % 10 === 0 ? "corner" : i < 10 ? "left" : i < 20 ? "top" : i < 30 ? "right" : "bottom";
  return {
    x: offset(col, CORNER_W, CELL_W),
    y: offset(row, CORNER_H, CELL_H),
    w: length(col, CORNER_W, CELL_W),
    h: length(row, CORNER_H, CELL_H),
    side,
  };
}

/** Footprint of a piece; the drawing is taller and goes up from it. */
export const PAWN_SIZE = 2.5;
export const PAWN_HEIGHT = 3.7;
/** How much of a pawn is over its space; the rest is on the table, so it never hides the name. */
const PAWN_OVERLAP = 0.7;
/** Rows are further apart in a corner, so the front one doesn't hide the back one. */
const CORNER_ROW = 1.15;
const CORNER_SLIDE = 1.35;
/** Free strip the center keeps for the first row of pawns. */
export const PAWN_MARGIN = PAWN_SIZE - PAWN_OVERLAP + 0.3;

/**
 * Center of pawn `index` of `count` pawns in the same space. Pawns stand on the inner edge of the
 * space and pile up towards the center; in the corners, over the icon and above the name.
 */
export function pawnSpot(position: number, index: number, count: number): { x: number; y: number } {
  const { x, y, w, h, side } = spaceRect(position);
  const sideways = side === "left" || side === "right";
  const along = Math.min(count, side === "corner" ? 4 : sideways ? 2 : 3);
  const slide = ((index % along) - (along - 1) / 2) * PAWN_SIZE;
  const row = Math.floor(index / along) * PAWN_SIZE;
  if (side === "corner") return { x: x + w / 2 + slide * CORNER_SLIDE, y: y + 0.7 + PAWN_SIZE / 2 + row * CORNER_ROW };
  const depth = PAWN_SIZE / 2 - PAWN_OVERLAP + row;
  if (side === "left") return { x: x + w + depth, y: y + h / 2 + slide };
  if (side === "right") return { x: x - depth, y: y + h / 2 + slide };
  return { x: x + w / 2 + slide, y: side === "top" ? y + h + depth : y - depth };
}

export function deedRows(id: number): { label: string; value: string }[] {
  const property = propertyAt(id);
  const mortgage = { label: "Hipoteca", value: money(mortgageValue(id)) };
  if (property.kind === "terminal") {
    return [
      ...TERMINAL_RENT.map((rent, i) => ({ label: `Com ${i + 1} ${i ? "terminais" : "terminal"}`, value: money(rent) })),
      mortgage,
    ];
  }
  if (property.kind === "utility") {
    return [
      { label: "Com 1 serviço", value: `${UTILITY_FACTOR[0]} x os dados` },
      { label: "Com 2 serviços", value: `${UTILITY_FACTOR[1]} x os dados` },
      mortgage,
    ];
  }
  const rent = (percent: number) => money((property.price * percent) / 100);
  const [bare, ...built] = LOT_RENT_PERCENT;
  return [
    { label: "Sem construção", value: rent(bare) },
    { label: "Grupo completo", value: rent(GROUP_RENT_PERCENT) },
    ...built.map((percent, i) => ({
      label: i + 1 === HOTEL ? "Hotel" : `${i + 1} casa${i ? "s" : ""}`,
      value: rent(percent),
    })),
    { label: "Cada construção", value: money(levelCost(id)) },
    mortgage,
  ];
}

export interface GroupChip {
  /** A property of the group, for its color and name. */
  id: number;
  owned: number;
  complete: boolean;
}

/** One chip for each color (or terminals, or utilities) where the player has something. */
export function groupChips(properties: readonly PropertyInfo[], playerId: string): GroupChip[] {
  const mine = new Set(properties.filter((p) => p.ownerId === playerId).map((p) => p.id));
  const seen = new Set<number>();
  const chips: GroupChip[] = [];
  for (const { id } of PROPERTIES) {
    if (seen.has(id)) continue;
    const group = siblings(id);
    group.forEach((p) => seen.add(p.id));
    const owned = group.filter((p) => mine.has(p.id)).length;
    if (owned > 0) chips.push({ id, owned, complete: owned === group.length });
  }
  return chips;
}

export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** What the sounds follow. */
export interface SoundSnapshot {
  logSeq: number;
  rollSeq: number;
  turnId: string | null;
  phase: Phase;
  price: number;
}

export type HostCue = "win" | "roll" | "lose" | "wrong" | "card" | "coin" | "hit" | "scoreboard" | "turn" | "tap";

const MONEY: readonly LogEntry["type"][] = ["bought", "paid", "received", "salary", "pot", "traded", "mortgaged", "redeemed", "sold"];

/** At most one sound for each change. `log` is the whole history of the new state. */
export function cueFor(before: SoundSnapshot, now: SoundSnapshot, log: readonly LogEntry[]): HostCue | null {
  if (now.phase === "final") return before.phase === "final" ? null : "win";
  if (now.rollSeq > before.rollSeq) return "roll";
  const types = log.filter((e) => e.seq > before.logSeq).map((e) => e.type);
  const has = (...wanted: LogEntry["type"][]) => types.some((t) => wanted.includes(t));
  if (has("bankrupt", "quit")) return "lose";
  if (has("arrested")) return "wrong";
  if (has("last_round")) return "scoreboard";
  if (has("card")) return "card";
  if (has(...MONEY)) return "coin";
  if (has("built")) return "hit";
  if (now.turnId !== before.turnId && now.turnId !== null) return "turn";
  return now.price > before.price ? "tap" : null;
}
