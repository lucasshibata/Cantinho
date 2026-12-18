/** Every tunable number of Dobradinha lives here. */

/** Cards in hand (refilled up to this limit). */
export const HAND_SIZE = 6;
/** Hand limit with six seats (the deck would run dry too fast otherwise). */
export const HAND_SIZE_SIX_PLAYERS = 5;
/** Rounds of a normal match (long match = one round per seat). */
export const ROUNDS = 3;
/** With two players, cards set aside face down each round (they come back next round). */
export const TWO_PLAYER_SET_ASIDE = 10;

/**
 * Design decision: can skip/reverse open a climb? Off by default. Even when off, a player
 * whose hand has ONLY skip/reverse cards may play one to open (value stays 0, turn passes),
 * otherwise they could never act.
 */
export const SPECIALS_CAN_OPEN = false;

/** Points lost at the end of the round by whoever holds the "Ops! Esqueci!" card. */
export const FORGOTTEN_PENALTY = 1;

/** Values a wild card may take. */
export const MIN_WILD = 2;
export const MAX_WILD = 12;

/** How long the round result stays on screen before the next round starts by itself. */
export const ROUND_RESULT_MS = 15_000;
/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 12_000;
/**
 * A human gone for this long (continuously disconnected) can be removed by any connected human.
 * Longer than the autopilot grace (`ABSENT_GRACE_MS`): the bot plays for them first.
 */
export const REMOVE_AFTER_MS = 30_000;
/** Pace of the autopilot steps (play, draw, end turn) once it has taken over a dropped player. */
export const AUTOPILOT_STEP_MS = 1_500;

/** Minimum / maximum seats. */
export const MIN_SEATS = 2;
export const MAX_SEATS = 6;

/** Bot tuning (reaction times in ms and play style). */
export const BOT_ACT_MIN_MS = 900;
export const BOT_ACT_MAX_MS = 2_200;
export const BOT_REFILL_MIN_MS = 400;
export const BOT_REFILL_MAX_MS = 800;
/** Extra cost (in value points) the bot sees in a play that doubles the climb. */
export const BOT_DOUBLE_PENALTY = 6;
/** The bot opens with a pair when it sums at most this much... */
export const BOT_LOW_PAIR_MAX = 6;
/** ...with this chance (drawn once per situation). */
export const BOT_LOW_PAIR_CHANCE = 0.5;
