/** Every adjustable number of Rota Estelar (the board itself is in `board.ts`). */
export const SHIPS = 4;
/** "Partida rápida". */
export const QUICK_SHIPS = 2;

/** Time to roll, and again to choose the ship. */
export const ACTION_MS = 20_000;
/** Turns in a row with something done by the clock before a player is removed. */
export const MAX_MISSED_TURNS = 3;
/** This many sixes in a row void the roll and end the turn. */
export const MAX_SIXES = 3;
/** Silent help: without a ship in play, after this many rolls with no 6 the next one is a 6. */
export const DRY_ROLLS = 4;

/** The 3D dice (`DICE_THROW_MS`, 1.4 s) land and there is still a moment to read the number. */
export const REVEAL_MS = 1_900;
/** One square of the walk, on every screen. */
export const STEP_MS = 230;
/** Captured ships fly back to their planets. */
export const RETURN_MS = 700;
/** Reading the outcome before the next roll. */
export const SHOW_MS = 1_200;
export const STUCK_MS = 1_000;
export const THIRD_SIX_MS = 2_200;
/** Final screen before the room scoreboard. */
export const FINAL_MS = 12_000;

/* Bots */
export const BOT_ROLL_MIN_MS = 500;
export const BOT_ROLL_MAX_MS = 1_100;
export const BOT_MOVE_MIN_MS = 700;
export const BOT_MOVE_MAX_MS = 1_700;
/** How much a bot's opinion of each move wobbles (a capture is worth about 40). */
export const BOT_NOISE = 14;
