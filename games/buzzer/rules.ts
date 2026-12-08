import type { GamePlayer } from "@party-games/game-sdk";
import type { Input, State } from "./types";

/** All tunable numbers live here. */
export const TOTAL_ROUNDS = 5;
export const GET_READY_MIN_MS = 2000;
export const GET_READY_MAX_MS = 5000;
export const GO_TIMEOUT_MS = 4000;
export const ROUND_RESULT_MS = 3500;
export const FINAL_MS = 4000;
/** Points by arrival position (1st, 2nd, 3rd); everyone else who pressed gets the last value. */
export const POINTS_BY_POSITION: readonly number[] = [100, 60, 30];
export const POINTS_OTHER = 10;

export type PressOutcome = "accepted" | "false_start" | "ignored";

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  return (input as { type?: unknown }).type === "press" ? { type: "press" } : null;
}

export function pointsForPosition(index: number): number {
  return POINTS_BY_POSITION[index] ?? POINTS_OTHER;
}

/** Random wait before GO, in [GET_READY_MIN_MS, GET_READY_MAX_MS). */
export function getReadyDelay(random: () => number): number {
  return Math.floor(GET_READY_MIN_MS + random() * (GET_READY_MAX_MS - GET_READY_MIN_MS));
}

export function createInitialState(players: readonly GamePlayer[]): State {
  const totals: Record<string, number> = {};
  for (const p of players) totals[p.id] = 0;
  return {
    phase: "get_ready",
    round: 0,
    totalRounds: TOTAL_ROUNDS,
    goAt: null,
    goDeadline: null,
    presses: [],
    lockedOut: [],
    totals,
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export function startRound(state: State, round: number): void {
  state.phase = "get_ready";
  state.round = round;
  state.goAt = null;
  state.goDeadline = null;
  state.presses = [];
  state.lockedOut = [];
}

export function beginGo(state: State, now: number): void {
  state.phase = "go";
  state.goAt = now;
  state.goDeadline = now + GO_TIMEOUT_MS;
}

export function applyPress(state: State, playerId: string, now: number): PressOutcome {
  if (!(playerId in state.totals)) return "ignored";
  if (state.lockedOut.includes(playerId)) return "ignored";
  if (state.phase === "get_ready") {
    state.lockedOut.push(playerId);
    return "false_start";
  }
  if (state.phase !== "go" || state.goAt === null) return "ignored";
  if (state.presses.some((p) => p.playerId === playerId)) return "ignored";
  state.presses.push({ playerId, reactionMs: Math.max(0, Math.round(now - state.goAt)) });
  return "accepted";
}

/** Connected players who can still press in this round. */
export function waitingFor(state: State, connectedIds: readonly string[]): string[] {
  return connectedIds.filter(
    (id) => !state.lockedOut.includes(id) && !state.presses.some((p) => p.playerId === id),
  );
}

export function isRoundComplete(state: State, connectedIds: readonly string[]): boolean {
  return state.phase === "go" && waitingFor(state, connectedIds).length === 0;
}

/** Awards points for the current round and moves to `round_result`. */
export function finishRound(state: State): void {
  state.presses.forEach((press, index) => {
    state.totals[press.playerId] = (state.totals[press.playerId] ?? 0) + pointsForPosition(index);
  });
  state.phase = "round_result";
  state.goDeadline = null;
}

export function isLastRound(state: State): boolean {
  return state.round >= state.totalRounds;
}

/** Removes a player who left for good. Points of already-scored rounds are dropped too. */
export function dropPlayer(state: State, playerId: string): void {
  state.totals = Object.fromEntries(Object.entries(state.totals).filter(([id]) => id !== playerId));
  if (state.phase === "get_ready" || state.phase === "go") {
    state.presses = state.presses.filter((p) => p.playerId !== playerId);
    state.lockedOut = state.lockedOut.filter((id) => id !== playerId);
  }
}

/** Ids of players that were tracked in the state but are no longer in the room. */
export function departedIds(state: State, players: readonly GamePlayer[]): string[] {
  const present = new Set(players.map((p) => p.id));
  return Object.keys(state.totals).filter((id) => !present.has(id));
}

/** Ranks ids by total (desc); ties share the rank. */
export function rankTotals(
  totals: Readonly<Record<string, number>>,
  ids: readonly string[],
): Array<{ playerId: string; total: number; rank: number }> {
  const sorted = ids
    .map((playerId) => ({ playerId, total: totals[playerId] ?? 0 }))
    .sort((a, b) => b.total - a.total);
  return sorted.map((entry) => ({
    ...entry,
    rank: sorted.findIndex((e) => e.total === entry.total) + 1,
  }));
}
