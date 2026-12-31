import type { Blinds, MatchConfig } from "./types";

/** Every adjustable number of the game. */

export const MAX_SEATS = 9;

/* Choices of the leader. The server accepts only these values. */
export const STACK_CHOICES = [500, 1_000, 2_000, 5_000, 10_000] as const;
/** Small blinds; the big blind is always the double. */
export const SMALL_BLIND_CHOICES = [5, 10, 25, 50] as const;
export const TURN_SECONDS_CHOICES = [15, 20, 30, 45, 60] as const;
export const LEVEL_MINUTES_CHOICES = [3, 5, 8, 10, 15] as const;
/** The starting stack must be worth at least this many big blinds. */
export const MIN_STACK_IN_BB = 10;

export const DEFAULT_CONFIG: MatchConfig = {
  mode: "cash",
  startingStack: 1_000,
  smallBlind: 5,
  turnSeconds: 30,
  levelMinutes: 5,
  ante: false,
};

/** Tournament: small blind of each level = the first one times this; after the last, it doubles. */
export const LEVEL_MULTIPLIERS = [1, 2, 3, 4, 6, 8, 10, 15, 20, 30, 40, 60, 80, 100, 150, 200] as const;

/** `level` is 1-based. The ante (when on) is a tenth of the big blind, at least 1. */
export function blindsAt(config: MatchConfig, level: number): Blinds {
  const last = LEVEL_MULTIPLIERS.length;
  const table = LEVEL_MULTIPLIERS[Math.min(level, last) - 1] ?? 1;
  const factor = config.mode === "cash" ? 1 : table * 2 ** Math.max(0, level - last);
  const small = config.smallBlind * factor;
  const ante = config.mode === "tournament" && config.ante ? Math.max(1, Math.round(small / 5)) : 0;
  return { small, big: small * 2, ante };
}

/* Pace (ms). */
/** Cards going out before the first player may act. */
export const DEAL_MS = 1_800;
/** Bets go to the pot and the next street opens. */
export const STREET_MS = 1_300;
/** Everybody all-in: suspense before each remaining street, and before the showdown. */
export const RUNOUT_MS = 2_600;
/** Result of a hand won without showdown. */
export const RESULT_FOLD_MS = 4_500;
/** Result with showdown. */
export const RESULT_SHOWDOWN_MS = 9_000;
/** A pre-action chosen earlier plays after this long. */
export const PRE_ACTION_MS = 700;
/** Turn of somebody who is away. */
export const AWAY_TURN_MS = 3_000;
/** Turns in a row lost to the clock that make a connected player "away" (a dropped one: 1). */
export const TIMEOUTS_TO_AWAY = 2;
/** Final screen before the room scoreboard. */
export const FINAL_MS = 15_000;

/** Last events kept in the views. */
export const LOG_SIZE = 8;
