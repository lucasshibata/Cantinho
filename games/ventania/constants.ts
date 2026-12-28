/** Every tunable number of Ventania lives here (the balance is changed only in this file and in the
 * costs of `cards.ts`). */
import type { MapSize } from "./map";
import type { BaseKind, Bundle, Phase, Resource, TurnSeconds } from "./types";

/* Seats */
export const MIN_SEATS = 3;
export const MAX_SEATS = 6;
/** One human alone plays with bots up to this many seats. */
export const SOLO_SEATS = 4;
/** With fewer active seats than this (people left for good) the match ends. */
export const MIN_ACTIVE_SEATS = 2;
/** From this many seats on, the match uses the large map. */
export const LARGE_MAP_FROM = 5;

/* Match */
export const TARGET_PRESTIGE = 12;
/** A round = one turn of each player. */
export const MAX_ROUNDS = 15;

/* Board: every map has one isle without resource, the cave. */
export const ISLE_RESOURCES: Record<MapSize, Record<Resource, number>> = {
  small: { cloth: 5, copper: 4, seeds: 5, glass: 4, amber: 4 },
  large: { cloth: 6, copper: 6, seeds: 6, glass: 6, amber: 6 },
};
/** How many isles have each number. */
export const ISLE_NUMBERS: Record<MapSize, Readonly<Record<number, number>>> = {
  small: { 2: 1, 3: 2, 4: 3, 5: 3, 6: 2, 8: 2, 9: 3, 10: 3, 11: 2, 12: 1 },
  large: { 2: 2, 3: 3, 4: 3, 5: 4, 6: 3, 8: 3, 9: 4, 10: 3, 11: 3, 12: 2 },
};
/** Sum of the dice that wakes the Guardian; no isle has it. */
export const GUARDIAN_ROLL = 7;

/* Bases */
export const BASE_KINDS: readonly BaseKind[] = ["outpost", "village", "citadel"];
/** Units each neighbour isle gives when its number comes up. */
export const BASE_YIELD: Record<BaseKind, number> = { outpost: 1, village: 2, citadel: 3 };
/** Total worth (an upgrade replaces the previous value). */
export const BASE_PRESTIGE: Record<BaseKind, number> = { outpost: 1, village: 2, citadel: 4 };

/** Fewest bridges between two bases, of anyone (`cloudIsFree`: never on neighbour clouds). */
export const BASE_DISTANCE = 2;

/* Costs */
const none: Bundle = { cloth: 0, copper: 0, seeds: 0, glass: 0, amber: 0 };
export const BRIDGE_COST: Bundle = { ...none, cloth: 1, copper: 1 };
export const BASE_COST: Record<BaseKind, Bundle> = {
  outpost: { ...none, cloth: 1, copper: 1, seeds: 1, glass: 1 },
  village: { ...none, seeds: 2, amber: 2 },
  citadel: { ...none, copper: 1, glass: 2, amber: 2 },
};
export const INVENTION_COST: Bundle = { ...none, seeds: 1, glass: 1, amber: 1 };

/* Trades */
export const BANK_RATE = 3;
/** Open offers one player may have at the same time. */
export const MAX_OPEN_OFFERS = 3;
/** Most units of one resource on one side of an offer. */
export const MAX_OFFER_UNITS = 9;

/* The Guardian of the Skies */
/** Whoever holds more than this when a 7 comes up pays half (rounded down). */
export const TRIBUTE_ABOVE = 7;

/* Orders and inventions */
export const OPEN_ORDERS = 3;
export const INVENTION_COPIES = 4;
export const MAX_INVENTIONS_PER_TURN = 1;
/** "Fole": resources received. */
export const BELLOWS_PICKS = 2;
/** "Selo do Mercador": bank trades at `SEAL_RATE` this turn. */
export const SEAL_TRADES = 2;
export const SEAL_RATE = 1;

/* Clocks (ms). The VIP chooses the time of a turn before the match; null = no limit. */
export const TURN_CHOICES: readonly TurnSeconds[] = [null, 300, 180, 120, 90];
export const DEFAULT_TURN_SECONDS: TurnSeconds = null;
/** The other choices follow the time of a turn: with 90 s, 15 s to roll and 30 s for the rest. */
export const PHASE_SHARE = { roll: 1 / 6, tribute: 1 / 3, guardian: 1 / 3, turn: 1 } as const;
/** Dice (the 3D throw takes `DICE_THROW_MS` of it) and production on the TV. */
export const DICE_MS = 5_200;
/** Shortest clock of a turn resumed after the flute. */
export const TURN_RESUME_MS = 20_000;
/** Each step of the turn of someone gone for longer than the common grace period. */
export const ABSENT_STEP_MS = 1_500;
/** Final ranking on screen before the room scoreboard. */
export const FINAL_MS = 15_000;
/** Remaining time from which the clocks turn red. */
export const TIMER_WARNING_MS = 10_000;
/** Phases that only pass by themselves: their clock is not shown (nobody has anything to do). */
export const SILENT_PHASES: readonly Phase[] = ["dice", "final"];

/** Room scoreboard: prestige plus this for the winner(s). */
export const WINNER_BONUS = 3;

/** Request ids remembered per player, to ignore repeated inputs. */
export const REMEMBERED_REQUESTS = 40;

/** Bot pacing. */
export const BOT_MIN_MS = 1_200;
export const BOT_MAX_MS = 2_800;
/** A bot waits this long before ending its turn while a person can still answer its offer. */
export const BOT_OFFER_WAIT_MS = 12_000;
