/** Every tunable number of Ventania lives here (the balance is changed only in this file and in the
 * costs of `cards.ts`). */
import type { Bundle, Phase } from "./types";

/* Seats */
export const MIN_SEATS = 3;
export const MAX_SEATS = 6;
/** One human alone plays with bots up to this many seats. */
export const SOLO_SEATS = 4;
/** With fewer active seats than this (people left for good) the match ends. */
export const MIN_ACTIVE_SEATS = 2;

/* Match */
export const TARGET_PRESTIGE = 12;
export const MAX_ROUNDS = 12;

/* Wind */
export const WIND_COPIES_PER_SECTOR = 2;
/** Reshuffle the whole wind deck when fewer cards than this are left, before revealing. */
export const WIND_RESHUFFLE_BELOW = 4;
export const STRONG_YIELD = 3;
export const BREEZE_YIELD = 2;
export const ATELIER_MULTIPLIER = 2;
/** Resources chosen by whoever produced nothing. */
export const CONSOLATION_PICKS = 1;

/* Prestige */
export const WORKSHOP_PRESTIGE = 1;
/** Total worth of an atelier (it replaces the workshop's point). */
export const ATELIER_PRESTIGE = 2;
export const BAZAAR_PRESTIGE = 1;

/* Map limits */
export const WORKSHOPS_PER_ISLE = 2;
export const BRIDGES_PER_EDGE = 2;

/* Costs */
const none: Bundle = { cloth: 0, copper: 0, seeds: 0, glass: 0, amber: 0 };
export const BRIDGE_COST: Bundle = { ...none, cloth: 1, copper: 1 };
export const WORKSHOP_COST: Bundle = { ...none, cloth: 1, seeds: 1, glass: 1 };
export const ATELIER_COST: Bundle = { ...none, amber: 2, copper: 2 };
export const INVENTION_COST: Bundle = { ...none, amber: 1, glass: 1 };

/* Fair */
export const BANK_RATE = 3;
export const BANK_RATE_BAZAAR = 2;
/** Open offers one player may have at the same time. */
export const MAX_OPEN_OFFERS = 3;
/** Most units of one resource on one side of an offer. */
export const MAX_OFFER_UNITS = 9;

/* Planning */
export const MAX_ACTIONS = 2;

/* Orders and inventions */
export const OPEN_ORDERS = 3;
export const INVENTION_COPIES = 4;
export const MAX_INVENTIONS_PER_ROUND = 1;
/** "Fole": resources received. */
export const BELLOWS_PICKS = 2;
/** "Selo do Bazar": bank trades at `SEAL_RATE` this round. */
export const SEAL_TRADES = 2;
export const SEAL_RATE = 1;

/* Storm: voted at the end of these rounds; the sector is dead for the next STORM_ROUNDS rounds. */
export const STORM_VOTE_ROUNDS: readonly number[] = [3, 6, 9];
export const STORM_ROUNDS = 2;

/* Phase clocks (ms) */
export const INTRO_MS = 60_000;
/** Each placement (workshop + bridge); on timeout the server places for the player. */
export const PLACEMENT_MS = 45_000;
/** Same, when the player whose turn it is dropped. */
export const PLACEMENT_ABSENT_MS = 20_000;
/** The wind animation; also the shortest wind phase. */
export const WIND_MS = 7_000;
/** Longest wind phase, when someone has to pick a resource. */
export const WIND_CHOICE_MS = 20_000;
export const FAIR_MS = 75_000;
export const PLANNING_MS = 45_000;
/** Each resolved action on the TV. */
export const RESOLVE_STEP_MS = 2_600;
/** Resolution with nothing to show ("Ninguém programou ações"). */
export const RESOLVE_EMPTY_MS = 2_000;
export const ROUND_END_MS = 6_000;
export const STORM_VOTE_MS = 25_000;
export const STORM_RESULT_MS = 6_000;
/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 15_000;
/** Remaining time from which the clocks turn red. */
export const TIMER_WARNING_MS = 10_000;
/** Phases that only pass by themselves: their clock is not shown (nobody has anything to do). */
export const SILENT_PHASES: readonly Phase[] = ["resolution", "round_end", "storm_result", "final"];

/** Room scoreboard: prestige plus this for the winner(s). */
export const WINNER_BONUS = 3;

/** Request ids remembered per player, to ignore repeated inputs. */
export const REMEMBERED_REQUESTS = 40;

/** Bot pacing. */
export const BOT_MIN_MS = 1_200;
export const BOT_MAX_MS = 3_500;
