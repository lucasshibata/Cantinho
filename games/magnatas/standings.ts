import { worthParts } from "./property";
import type { Standing, State } from "./types";

/** Best first: who is still playing by worth, then the bankrupt ones (last out first), then quitters. */
export function buildStandings(state: State): Standing[] {
  const rows = state.seats.map((seat) => {
    const parts = worthParts(state, seat.playerId);
    return {
      outOrder: seat.outOrder,
      standing: {
        playerId: seat.playerId,
        place: null as number | null,
        worth: seat.cash + parts.land + parts.buildings,
        cash: seat.cash,
        ...parts,
        out: seat.out,
      } satisfies Standing,
    };
  });
  const group = (out: Standing["out"]) => (out === null ? 0 : out === "bankrupt" ? 1 : 2);
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    group(a.standing.out) - group(b.standing.out) ||
    (a.standing.out === null
      ? b.standing.worth - a.standing.worth ||
        b.standing.cash - a.standing.cash ||
        b.standing.properties - a.standing.properties
      : b.outOrder - a.outOrder);
  rows.sort(compare);
  rows.forEach((row, i) => {
    if (row.standing.out === "quit") return;
    const above = rows[i - 1];
    row.standing.place = above && compare(above, row) === 0 ? above.standing.place : i + 1;
  });
  return rows.map((r) => r.standing);
}

/** For the room: higher is better, ties equal, 0 for who gave up. */
export function roomScores(state: State): Record<string, number> {
  return Object.fromEntries(
    buildStandings(state).map((s) => [
      s.playerId,
      s.place === null ? 0 : state.seats.length + 1 - s.place,
    ]),
  );
}
