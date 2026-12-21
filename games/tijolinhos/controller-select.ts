import { sortByColor, sortByNumber } from "./tiles";
import type { Destination, PlayerView } from "./types";

/**
 * Pure helpers of the phone: what can be picked, where it can go, how drop targets are encoded in
 * `data-drop` attributes, and how the rack is ordered (only on this phone).
 */

/** The slice of the player view the helpers need. */
export type DraftView = Pick<PlayerView, "myTurn" | "opened" | "rack" | "table" | "turn">;

/** A place a tile can be dropped. `index` undefined = at the end of the meld. */
export type DropTarget =
  | { kind: "meld"; meldId: string; index?: number }
  | { kind: "new" }
  | { kind: "rack" };

export type TileLocation = { where: "rack" } | { where: "table"; meldId: string; index: number };

export function tileLocation(view: DraftView, tileId: string): TileLocation | null {
  if (view.rack.includes(tileId)) return { where: "rack" };
  for (const meld of view.table) {
    const index = meld.tiles.indexOf(tileId);
    if (index >= 0) return { where: "table", meldId: meld.id, index };
  }
  return null;
}

export function canPickTile(view: DraftView, tileId: string): boolean {
  if (!view.myTurn || !view.turn) return false;
  // Even before the opening the whole table can be moved (the confirm checks the opening meld).
  return tileLocation(view, tileId) !== null;
}

export function canDropOn(view: DraftView, tileId: string, target: DropTarget): boolean {
  if (!canPickTile(view, tileId)) return false;
  const loc = tileLocation(view, tileId);
  if (!loc) return false;
  if (target.kind === "rack") {
    return loc.where === "table" && (view.turn?.placedTileIds.includes(tileId) ?? false);
  }
  if (target.kind === "new") {
    if (loc.where === "rack") return true;
    const from = view.table.find((m) => m.id === loc.meldId);
    return from !== undefined && from.tiles.length > 1;
  }
  const meld = view.table.find((m) => m.id === target.meldId);
  if (!meld) return false;
  return true;
}

export function toDestination(target: DropTarget): Destination {
  if (target.kind === "rack") return { kind: "rack" };
  if (target.kind === "new") return { kind: "new" };
  return target.index === undefined
    ? { kind: "meld", meldId: target.meldId }
    : { kind: "meld", meldId: target.meldId, index: target.index };
}

/** `data-drop` value of a target: `rack`, `new`, `meld:<id>` or `meld:<id>:<index>`. */
export function dropAttr(target: DropTarget): string {
  if (target.kind === "meld") {
    return target.index === undefined ? `meld:${target.meldId}` : `meld:${target.meldId}:${target.index}`;
  }
  return target.kind;
}

export function parseDropAttr(value: string | null | undefined): DropTarget | null {
  if (value === "rack") return { kind: "rack" };
  if (value === "new") return { kind: "new" };
  if (!value) return null;
  const parts = value.split(":");
  if (parts[0] !== "meld" || !parts[1]) return null;
  if (parts.length === 2) return { kind: "meld", meldId: parts[1] };
  const index = Number(parts[2]);
  if (parts.length !== 3 || !Number.isInteger(index) || index < 0) return null;
  return { kind: "meld", meldId: parts[1], index };
}

export type SortMode = "color" | "number";

export const SORT_STORAGE_KEY = "pg:tijolinhos:sort";

export function parseSortMode(raw: string | null): SortMode {
  return raw === "number" ? "number" : "color";
}

export function orderRack(rack: readonly string[], mode: SortMode): string[] {
  return mode === "number" ? sortByNumber(rack) : sortByColor(rack);
}
