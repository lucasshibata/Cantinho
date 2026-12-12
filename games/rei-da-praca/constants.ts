/** Every tunable number of Rei da Praça lives here. */

/** Minimum / maximum seats. One human alone plays with bots up to `SOLO_SEATS`. */
export const MIN_SEATS = 2;
export const MAX_SEATS = 6;
export const SOLO_SEATS = 4;

/** Monster stats. */
export const START_HP = 10;
export const MAX_HP = 10;
export const START_FAME = 0;
export const START_ENERGY = 0;
export const WIN_FAME = 20;

/** Dice per turn and rolls per turn, before cards. */
export const BASE_DICE = 6;
export const BASE_ROLLS = 3;
/** Fame for a number triple is the number itself, plus this for each extra matching die. */
export const TRIPLE_SIZE = 3;
export const EXTRA_DIE_FAME = 1;

/** Fame for starting a turn inside a spot, and for entering one. */
export const START_IN_SPOT_FAME = 2;
export const ENTER_SPOT_FAME = 1;
/** Living monsters at the start of the match from which the Avenida opens (2 spots). */
export const TWO_SPOTS_FROM = 5;
/** The Avenida closes when the living monsters drop to this number or fewer. */
export const AVENIDA_CLOSES_AT = 4;

/** Market. */
export const MARKET_SIZE = 3;
export const SWEEP_COST = 2;

/** Room scoreboard: final fame plus this for each winner. */
export const WINNER_BONUS = 5;

/** Lines kept in `State.feed`. */
export const FEED_SIZE = 8;

/** Time a monster in a spot has to choose leave/stay; connected humans who do not answer stay. */
export const YIELD_MS = 12_000;
/** Disconnected humans asked to yield are answered by the bot brain after this wait. */
export const YIELD_ABSENT_MS = 3_000;

/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 20_000;

/** A disconnected human on turn is played by the bot brain after this wait... */
export const AUTOPILOT_AFTER_MS = 15_000;
/** ...and then each of their steps (roll, mark, buy...) after this delay while disconnected. */
export const AUTOPILOT_STEP_MS = 1_200;

/** Bot reaction times (ms). */
export const BOT_ROLL_MIN_MS = 900;
export const BOT_ROLL_MAX_MS = 1_800;
/** Time to mark each die to swap. */
export const BOT_MARK_MS = 450;
export const BOT_YIELD_MIN_MS = 1_500;
export const BOT_YIELD_MAX_MS = 4_000;
export const BOT_BUY_MIN_MS = 1_200;
export const BOT_BUY_MAX_MS = 2_500;

/** Cosmetic monster names, dealt in shuffled order (art later, by index). */
export const MONSTER_NAMES: readonly string[] = [
  "Capivara Atômica",
  "Pombo Colossal",
  "Jacaré do Esgoto",
  "Tatu Blindado",
  "Sapo-Boi Nuclear",
  "Siri Gigante",
];
