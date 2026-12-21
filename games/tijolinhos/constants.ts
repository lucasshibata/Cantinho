import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import type { MatchOptions, TurnSeconds } from "./types";

/** Every tunable number of Tijolinhos lives here. */

/** Seats. One human alone plays with bots up to `SOLO_SEATS`. */
export const MIN_SEATS = 2;
export const MAX_SEATS = 4;
export const SOLO_SEATS = 3;

/** Tiles: values 1..MAX_VALUE in 4 colors, `COPIES` of each, plus `JOKERS`. 13 x 4 x 2 + 2 = 106. */
export const MAX_VALUE = 13;
export const COPIES = 2;
export const JOKERS = 2;

/** Tiles dealt to each rack at the start of a round. */
export const RACK_SIZE = 14;

/**
 * Opening (first play of each player in a round): at least one valid meld of this many tiles, all
 * from the player's own rack. No minimum points. With it, the table may be rearranged in the same turn.
 */
export const OPENING_MELD_SIZE = 3;
/** Value of a joker left on a rack at the end of a round. */
export const JOKER_PENALTY = 30;
/** Tiles drawn when the time runs out with an invalid or unfinished draft. */
export const PENALTY_TILES = 3;

/** Group: at most one tile per color. */
export const MAX_GROUP_SIZE = 4;
export const MIN_MELD_SIZE = 3;

/** Turn time choices offered in setup (null = no limit). */
export const TURN_CHOICES: readonly TurnSeconds[] = [30, 60, 90, 120, null];
/** Rounds choices offered in setup. */
export const ROUND_CHOICES: readonly number[] = [1, 2, 3, 5];

export const DEFAULT_OPTIONS: MatchOptions = { turnSeconds: 90, rounds: 1, botLevel: "medium" };

/** Remaining time from which the timer turns red and the "hurry" event fires. */
export const TIMER_WARNING_MS = 10_000;

/** Round result on screen before the next round. */
export const ROUND_RESULT_MS = 15_000;
/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 12_000;

/** A disconnected human on turn is played by the bot brain after this wait (the shared grace)... */
export const AUTOPILOT_AFTER_MS = ABSENT_GRACE_MS;
/** ...and then each step of their turns after this delay while still disconnected. */
export const AUTOPILOT_STEP_MS = 600;

/** Bot pacing: thinking before the first action of a turn, then each tile moved, then confirming. */
export const BOT_THINK_MIN_MS = 1_200;
export const BOT_THINK_MAX_MS = 2_600;
export const BOT_MOVE_MS = 450;
export const BOT_CONFIRM_MS = 700;
/**
 * Hard bots stop searching table rearrangements after visiting this many search nodes per turn
 * (a node budget instead of a clock, so tests stay deterministic).
 */
export const BOT_SEARCH_NODES = 20_000;

/** Safety net against loops: a round ends ("blocked") after this many turns. */
export const MAX_TURNS_PER_ROUND = 1_000;
