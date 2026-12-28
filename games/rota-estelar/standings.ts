import { PLANET, PORTAL } from "./board";
import type { State } from "./types";

export interface Standing {
  playerId: string;
  /** Null: removed, no place. */
  place: number | null;
}

/**
 * Finished players in order; then more ships in the Portal, then more progress (ships in the
 * planet count 0); still tied, they share the place. Removed players come last, with no place.
 */
export function standings(state: State): Standing[] {
  const rows = state.seats.map((seat) => {
    const order = state.finishedIds.indexOf(seat.playerId);
    const home = seat.ships.filter((p) => p === PORTAL).length;
    const progress = seat.ships.reduce((sum, p) => sum + (p === PLANET ? 0 : p), 0);
    const key = order >= 0 ? [2, -order, 0] : seat.removed ? [0, 0, 0] : [1, home, progress];
    return { playerId: seat.playerId, removed: seat.removed, key };
  });
  const compare = (a: number[], b: number[]) => a.reduce((r, v, i) => r || (b[i] ?? 0) - v, 0);
  rows.sort((a, b) => compare(a.key, b.key));
  return rows.map((row) => ({
    playerId: row.playerId,
    place: row.removed ? null : 1 + rows.filter((o) => compare(o.key, row.key) < 0).length,
  }));
}

/** Only the order matters to the room; 0 = no place. */
export function roomScores(state: State): Record<string, number> {
  return Object.fromEntries(
    standings(state).map(({ playerId, place }) => [playerId, place === null ? 0 : state.seats.length + 1 - place]),
  );
}
