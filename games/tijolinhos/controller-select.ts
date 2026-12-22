import { sortByColor, sortByNumber } from "./tiles";
import type { Destination, PlayerView } from "./types";

/**
 * Pure helpers of the phone: what can be selected, where it can go and how the rack is ordered (only
 * on this phone).
 *
 * A selection is a list of tile ids that move together: any tiles of the rack plus tiles of at most
 * ONE meld of the table. The other melds are then drop targets, so a tap on them is never ambiguous.
 */

/** The slice of the player view the helpers need. */
export type DraftView = Pick<PlayerView, "myTurn" | "opened" | "rack" | "table" | "turn">;

/** A place the selection can be dropped. `index` undefined = at the end of the meld. */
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

/** The table meld the selection takes tiles from (null: only rack tiles, or nothing). */
export function sourceMeldId(view: DraftView, selected: readonly string[]): string | null {
  return view.table.find((m) => m.tiles.some((id) => selected.includes(id)))?.id ?? null;
}

/** A tap on this tile selects or unselects it (else, on the table, it is a drop). */
export function canPickTile(view: DraftView, tileId: string, selected: readonly string[] = []): boolean {
  if (!view.myTurn || !view.turn) return false;
  // Even before the opening the whole table can be moved (the confirm checks the opening meld).
  const loc = tileLocation(view, tileId);
  if (!loc) return false;
  return loc.where === "rack" || selected.length === 0 || loc.meldId === sourceMeldId(view, selected);
}

/** Table tiles in reading order, then rack tiles in the order they were picked. */
function ordered(view: DraftView, ids: readonly string[]): string[] {
  const onTable = view.table.flatMap((m) => m.tiles).filter((id) => ids.includes(id));
  return [...onTable, ...ids.filter((id) => view.rack.includes(id))];
}

export function toggleTile(view: DraftView, selected: readonly string[], tileId: string): string[] {
  if (selected.includes(tileId)) return selected.filter((id) => id !== tileId);
  return canPickTile(view, tileId, selected) ? ordered(view, [...selected, tileId]) : [...selected];
}

/** Extends the selection to the start or the end of the meld it comes from. */
export function extendSelection(view: DraftView, selected: readonly string[], side: "start" | "end"): string[] {
  const tiles = view.table.find((m) => m.id === sourceMeldId(view, selected))?.tiles ?? [];
  const picked = tiles.map((id, i) => (selected.includes(id) ? i : -1)).filter((i) => i >= 0);
  if (picked.length === 0) return [...selected];
  const more = side === "start" ? tiles.slice(0, Math.max(...picked)) : tiles.slice(Math.min(...picked));
  return ordered(view, [...new Set([...selected, ...more])]);
}

export interface Split {
  meldId: string;
  /** The cut goes before this tile. */
  index: number;
  /** The second half: what moves to a meld of its own. */
  tileIds: string[];
}

/** Where "Dividir" cuts: before the first selected tile (after the last one, if it starts the meld). */
export function splitOf(view: DraftView, selected: readonly string[]): Split | null {
  if (selected.some((id) => view.rack.includes(id))) return null;
  const meld = view.table.find((m) => m.id === sourceMeldId(view, selected));
  if (!meld) return null;
  const picked = meld.tiles.map((id, i) => (selected.includes(id) ? i : -1)).filter((i) => i >= 0);
  const first = Math.min(...picked);
  const index = first > 0 ? first : Math.max(...picked) + 1;
  if (index >= meld.tiles.length) return null;
  return { meldId: meld.id, index, tileIds: meld.tiles.slice(index) };
}

export function canDropOn(view: DraftView, selected: readonly string[], target: DropTarget): boolean {
  if (selected.length === 0 || !view.myTurn || !view.turn) return false;
  if (!selected.every((id) => tileLocation(view, id))) return false;
  if (target.kind === "rack") {
    const placed = view.turn.placedTileIds;
    return selected.every((id) => placed.includes(id));
  }
  const source = view.table.find((m) => m.id === sourceMeldId(view, selected));
  if (target.kind === "new") {
    // A whole meld is already a meld of its own.
    return !source || source.tiles.length !== selected.length || !source.tiles.every((id) => selected.includes(id));
  }
  return view.table.some((m) => m.id === target.meldId) && target.meldId !== source?.id;
}

export function toDestination(target: DropTarget): Destination {
  if (target.kind === "rack") return { kind: "rack" };
  if (target.kind === "new") return { kind: "new" };
  return target.index === undefined
    ? { kind: "meld", meldId: target.meldId }
    : { kind: "meld", meldId: target.meldId, index: target.index };
}

export type SortMode = "color" | "number";

export const SORT_STORAGE_KEY = "pg:tijolinhos:sort";

export function parseSortMode(raw: string | null): SortMode {
  return raw === "number" ? "number" : "color";
}

export function orderRack(rack: readonly string[], mode: SortMode): string[] {
  return mode === "number" ? sortByNumber(rack) : sortByColor(rack);
}
