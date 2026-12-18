import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
/** Every tunable number of Caleidoscópio lives here. */

/** Minimum / maximum seats. One human alone plays with bots up to `SOLO_SEATS`. */
export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
export const SOLO_SEATS = 3;

/** Stones of each color in the bag: classic size up to 4 seats, bigger bag for 5 and 6. */
export const STONES_PER_COLOR = 20;
export const STONES_PER_COLOR_BIG_TABLE = 24;
/** Seats from which the bigger bag is used. */
export const BIG_TABLE_FROM = 5;

/** Piles per seat count (index = seats). */
export const PILES_BY_SEATS: Readonly<Record<number, number>> = { 2: 5, 3: 7, 4: 9, 5: 11, 6: 13 };
/** Stones dealt to each pile. */
export const STONES_PER_PILE = 4;

/** Penalty of each floor slot, left to right. Its length is the number of slots. */
export const FLOOR_PENALTIES: readonly number[] = [-1, -1, -2, -2, -2, -3, -3];
export const FLOOR_SLOTS = FLOOR_PENALTIES.length;

/** End-of-match bonuses. */
export const BONUS_ROW = 2;
export const BONUS_COLUMN = 7;
export const BONUS_COLOR = 10;

/** Safety net: the match ends after this round even if no wall row was completed. */
export const MAX_ROUNDS = 12;

/** Round scoring on screen before the next round (the TV animates `lastTiling`). */
export const TILING_MS = 7_000;
/** Extra tiling time per seat beyond 2 (more boards to animate). */
export const TILING_MS_PER_EXTRA_SEAT = 800;
/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 12_000;

/** A disconnected human on turn is played by the bot brain after this wait (the shared grace)... */
export const AUTOPILOT_AFTER_MS = ABSENT_GRACE_MS;
/** ...and then plays each of their turns after this delay while still disconnected. */
export const AUTOPILOT_MOVE_MS = 1_500;

/** Bot reaction time per turn (ms). */
export const BOT_MIN_MS = 1_200;
export const BOT_MAX_MS = 2_800;
