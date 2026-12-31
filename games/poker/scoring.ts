import type { PlayerRecord, State } from "./state";
import { seatOf } from "./state";
import type { StandingLine } from "./types";

const chipsOf = (state: State, id: string): number => seatOf(state, id)?.stack ?? 0;

/** Tournament players still in (not yet placed). */
export const alivePlayers = (state: State): PlayerRecord[] =>
  Object.values(state.records).filter((r) => r.place === null);

function cashStandings(state: State): StandingLine[] {
  const lines = state.seats.map((seat) => ({
    playerId: seat.playerId,
    // `total` is only above 0 when the match is dropped in the middle of a hand.
    chips: seat.stack + seat.total,
    net: seat.stack + seat.total - (state.records[seat.playerId]?.bought ?? 0),
  }));
  return lines
    .map((line) => ({ ...line, place: 1 + lines.filter((other) => other.net > line.net).length }))
    .sort((a, b) => a.place - b.place);
}

/** Players still in when the match is ended early are placed by chips. */
function tournamentStandings(state: State): StandingLine[] {
  const alive = alivePlayers(state);
  return Object.values(state.records)
    .map((record) => ({
      playerId: record.id,
      place:
        record.place ??
        1 + alive.filter((other) => chipsOf(state, other.id) > chipsOf(state, record.id)).length,
      chips: chipsOf(state, record.id),
      net: null,
    }))
    .sort((a, b) => a.place - b.place);
}

export function buildStandings(state: State): StandingLine[] {
  return state.config.mode === "cash" ? cashStandings(state) : tournamentStandings(state);
}

/** Scores handed to the room, in the game's own scale (it only ranks them). */
export function roomScores(state: State, playerIds: readonly string[]): Record<string, number> {
  const scores: Record<string, number> = Object.fromEntries(playerIds.map((id) => [id, 0]));
  const standings = state.standings ?? buildStandings(state);
  if (state.config.mode === "cash") {
    const played = standings.filter((l) => (state.records[l.playerId]?.handsDealt ?? 0) > 0);
    const lowest = Math.min(...played.map((l) => l.net ?? 0));
    for (const line of played) scores[line.playerId] = (line.net ?? 0) - lowest + 1;
  } else {
    for (const line of standings) {
      if (state.removedIds.includes(line.playerId)) continue;
      if ((state.records[line.playerId]?.handsDealt ?? 0) === 0) continue;
      scores[line.playerId] = standings.length - line.place + 1;
    }
  }
  // Who left the room is not ranked.
  return Object.fromEntries(playerIds.map((id) => [id, scores[id] ?? 0]));
}
