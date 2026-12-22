import type { MarkKind, TileMark, TurnView } from "./types";

/**
 * Colors of "what each player changed" (TV and phones). One per seat, away from the colors that
 * already mean something on a tile: green/blue (my draft), yellow (selected) and red (invalid).
 */
export const SEAT_COLORS = ["#ec4899", "#8b5cf6", "#f97316", "#f8fafc"] as const;

/** Solid ring = came from the rack; dashed ring = changed melds. */
export interface MarkLook {
  color: string;
  kind: MarkKind;
}

interface MarksView {
  seats: readonly { playerId: string }[];
  turn: Pick<TurnView, "playerId" | "placedTileIds" | "movedTileIds"> | null;
  marks: readonly TileMark[];
}

export function seatColor(seats: MarksView["seats"], playerId: string): string {
  const index = seats.findIndex((s) => s.playerId === playerId);
  return SEAT_COLORS[Math.max(0, index) % SEAT_COLORS.length] as string;
}

/**
 * The colored mark of each tile: the last turn of each player plus the live draft of whoever is
 * playing. `meId` (phones) leaves my own draft out: it has its own green/blue highlight.
 */
export function tileMarks(view: MarksView, meId: string | null = null): Map<string, MarkLook> {
  const out = new Map<string, MarkLook>();
  for (const m of view.marks) out.set(m.tileId, { color: seatColor(view.seats, m.playerId), kind: m.kind });
  const turn = view.turn;
  if (turn && turn.playerId !== meId) {
    const color = seatColor(view.seats, turn.playerId);
    for (const id of turn.movedTileIds) out.set(id, { color, kind: "moved" });
    for (const id of turn.placedTileIds) out.set(id, { color, kind: "placed" });
  }
  return out;
}
