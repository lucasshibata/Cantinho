/** Every adjustable number of Last One. */
export const HAND_SIZE = 7;
export const TURN_MS = 30_000;
/** Time to say "Last!" (or to be caught) after going down to one card. */
export const LAST_WINDOW_MS = 3_000;
export const LAST_PENALTY = 2;
/** Optional rule of the 9: time to tap the pile, and what the last one draws. */
export const RACE_MS = 5_000;
export const RACE_PENALTY = 2;
/** Turns in a row lost to the clock before a player is removed. */
export const MAX_MISSED_TURNS = 3;

export const ACTION_POINTS = 20;
export const WILD_POINTS = 50;

export const TARGETS = [200, 300, 500] as const;
export const DEFAULT_TARGET = 500;

/** Round result on screen before the next round starts by itself. */
export const ROUND_RESULT_MS = 15_000;
/** Final screen before the room scoreboard. */
export const FINAL_MS = 15_000;

/** Public log entries kept for the TV and the phones. */
export const LOG_SIZE = 4;

/* Bots */
export const BOT_PLAY_MIN_MS = 1_200;
export const BOT_PLAY_MAX_MS = 2_600;
/** Chance of saying "Last!" before playing the second to last card. */
export const BOT_CALL_CHANCE = 0.75;
/** Having forgotten, chance of still remembering inside the window. */
export const BOT_LATE_CALL_CHANCE = 0.5;
/** Chance of each bot catching someone who forgot. */
export const BOT_DENOUNCE_CHANCE = 0.35;
export const BOT_DENOUNCE_MIN_MS = 1_500;
export const BOT_DENOUNCE_MAX_MS = 2_700;
/** Chance of a bot noticing it can cut. */
export const BOT_CUT_CHANCE = 0.6;
export const BOT_CUT_MIN_MS = 900;
export const BOT_CUT_MAX_MS = 2_200;
/** Reaction in the race of the 9: slow enough for people to win most of them. */
export const BOT_TAP_MIN_MS = 1_000;
export const BOT_TAP_MAX_MS = 3_200;
