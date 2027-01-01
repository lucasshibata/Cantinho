import type { GamePlayer } from "@party-games/game-sdk";
import { AUTO_PLAY_AFTER_MS } from "./config";
import { activeSeats } from "./queries";
import type { State } from "./state";

/* Who the table is waiting for, and for whom the leader may ask the game to play. */

/** Humans in the match; a player the room no longer lists is gone. */
export function humansIn(state: State, players: readonly GamePlayer[]): GamePlayer[] {
  const ids = new Set(activeSeats(state).map((s) => s.playerId));
  return players.filter((p) => !p.isBot && ids.has(p.id));
}

/** The VIP if connected, else the first connected human of the match. */
export function leaderOf(state: State, players: readonly GamePlayer[]): string | null {
  const connected = humansIn(state, players).filter((p) => p.connected);
  return (connected.find((p) => p.isVip) ?? connected[0])?.id ?? null;
}

/** Humans who have to answer now (bots answer by themselves). */
function awaited(state: State, players: readonly GamePlayer[]): GamePlayer[] {
  const humans = humansIn(state, players);
  if (state.phase === "pick") {
    return humans.filter((p) => activeSeats(state).some((s) => s.playerId === p.id && s.travelerId === null));
  }
  if (state.phase !== "move" && state.phase !== "decide") return [];
  return humans.filter((p) => p.id === state.turnId);
}

export function absentOf(state: State, players: readonly GamePlayer[]): string | null {
  return awaited(state, players).find((p) => !p.connected)?.id ?? null;
}

/** Disconnected ones at once; everybody missing after a while. */
export function autoPlayTargets(state: State, players: readonly GamePlayer[], now: number): string[] {
  const late = now - state.stepStartedAt >= AUTO_PLAY_AFTER_MS;
  return awaited(state, players)
    .filter((p) => late || !p.connected)
    .map((p) => p.id);
}
