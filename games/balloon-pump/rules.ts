import type { GamePlayer } from "@party-games/game-sdk";
import type { Input, PlayerProgress, State } from "./types";

/** All tunable numbers live here. */
export const READY_MS = 5_000;
export const ROUND_MS = 40_000;
export const FINAL_MS = 8_000;
/** Strokes for the first balloon; each next balloon needs a bit more, up to the max. */
export const FIRST_BALLOON_PUMPS = 8;
export const PUMPS_STEP = 2;
export const MAX_BALLOON_PUMPS = 16;
/**
 * Fastest stroke rate a human can pump (~6.6 per second). Faster inputs are
 * ignored, so a modified client cannot spam strokes.
 */
export const MIN_PUMP_INTERVAL_MS = 150;
export const POINTS_PER_BALLOON = 10;
export const WIN_BONUS = 30;

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  return (input as { type?: unknown }).type === "pump" ? { type: "pump" } : null;
}

/** Strokes needed for the balloon after `popped` balloons. */
export function pumpsNeeded(popped: number): number {
  return Math.min(MAX_BALLOON_PUMPS, FIRST_BALLOON_PUMPS + popped * PUMPS_STEP);
}

function freshProgress(): PlayerProgress {
  return { pumps: 0, needed: pumpsNeeded(0), popped: 0, totalPumps: 0, lastPumpAt: null };
}

export function createInitialState(players: readonly GamePlayer[]): State {
  return {
    phase: "ready",
    playerIds: players.map((p) => p.id),
    progress: Object.fromEntries(players.map((p) => [p.id, freshProgress()])),
    phaseEndsAt: null,
    winnerIds: [],
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export function beginReady(state: State, now: number): void {
  state.phase = "ready";
  state.phaseEndsAt = now + READY_MS;
}

export function beginPlaying(state: State, now: number): void {
  state.phase = "playing";
  state.phaseEndsAt = now + ROUND_MS;
}

export type PumpOutcome = "pump" | "pop" | "too_fast" | "ignored";

/** One stroke from `playerId`. Pops the balloon when it reaches the needed strokes. */
export function applyPump(state: State, playerId: string, now: number): PumpOutcome {
  if (state.phase !== "playing") return "ignored";
  const progress = state.progress[playerId];
  if (!progress) return "ignored";
  if (progress.lastPumpAt !== null && now - progress.lastPumpAt < MIN_PUMP_INTERVAL_MS) {
    return "too_fast";
  }
  progress.lastPumpAt = now;
  progress.totalPumps += 1;
  progress.pumps += 1;
  if (progress.pumps < progress.needed) return "pump";
  progress.popped += 1;
  progress.pumps = 0;
  progress.needed = pumpsNeeded(progress.popped);
  return "pop";
}

/** Players with the most balloons (none when nobody popped a balloon). */
export function leaders(state: State): string[] {
  const best = Math.max(0, ...state.playerIds.map((id) => state.progress[id]?.popped ?? 0));
  if (best === 0) return [];
  return state.playerIds.filter((id) => state.progress[id]?.popped === best);
}

export function finishRound(state: State): void {
  state.phase = "final";
  state.phaseEndsAt = null;
  state.winnerIds = leaders(state);
}

/** 1-based rank by balloons popped; ties share the better position. */
export function rankOf(state: State, playerId: string): number {
  const mine = state.progress[playerId]?.popped ?? 0;
  return 1 + state.playerIds.filter((id) => (state.progress[id]?.popped ?? 0) > mine).length;
}

/** Removes a participant who left for good. */
export function dropPlayer(state: State, playerId: string): void {
  state.playerIds = state.playerIds.filter((id) => id !== playerId);
  Reflect.deleteProperty(state.progress, playerId);
  state.winnerIds = state.winnerIds.filter((id) => id !== playerId);
}

/** Points handed to the room: balloons popped, plus a bonus for the winners. */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => [
      id,
      (state.progress[id]?.popped ?? 0) * POINTS_PER_BALLOON +
        (state.winnerIds.includes(id) ? WIN_BONUS : 0),
    ]),
  );
}
