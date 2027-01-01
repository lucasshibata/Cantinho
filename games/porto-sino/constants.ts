import type { ActionKind, Character, MatchOptions } from "./types";

/** Every adjustable number of Porto Sino. */
export const COPIES = 3;
export const HAND_SIZE = 2;
export const START_COINS = 2;
/** With 2 players, who starts gets less. */
export const DUEL_STARTER_COINS = 1;
/** With this many coins the Golpe is mandatory. */
export const FORCED_COUP_COINS = 10;
export const EXCHANGE_DRAW = 2;

export const COUP_COST = 7;
export const STRIKE_COST = 3;
export const ODD_JOB_GAIN = 1;
export const AID_GAIN = 2;
export const TAX_GAIN = 3;
export const STEAL_MAX = 2;

export interface ActionRule {
  cost: number;
  /** Character that has to be claimed (null: anybody may do it). */
  character: Character | null;
  needsTarget: boolean;
  /** Characters that block it (empty: no block). */
  blockedBy: readonly Character[];
}

export const ACTION_RULES: Readonly<Record<ActionKind, ActionRule>> = {
  odd_job: { cost: 0, character: null, needsTarget: false, blockedBy: [] },
  aid: { cost: 0, character: null, needsTarget: false, blockedBy: ["treasurer"] },
  coup: { cost: COUP_COST, character: null, needsTarget: true, blockedBy: [] },
  tax: { cost: 0, character: "treasurer", needsTarget: false, blockedBy: [] },
  strike: { cost: STRIKE_COST, character: "shadow", needsTarget: true, blockedBy: ["guardian"] },
  steal: { cost: 0, character: "smuggler", needsTarget: true, blockedBy: ["smuggler", "spy"] },
  swap: { cost: 0, character: "spy", needsTarget: false, blockedBy: [] },
};

export const TURN_CHOICES_MS = [30_000, 45_000, 60_000, 90_000] as const;
export const REACT_CHOICES_MS = [8_000, 15_000, 25_000] as const;
export const DEFAULT_OPTIONS: MatchOptions = { turnMs: 45_000, reactMs: 15_000 };

/** Time to choose which influence to lose, and which cards to keep with the Espiã. */
export const LOSE_MS = 20_000;
export const EXCHANGE_MS = 30_000;
/** Challenge: drum roll without the answer, then the answer on screen. */
export const SUSPENSE_MS = 2_600;
export const REVEAL_MS = 2_600;
/** What just happened stays on screen before the game goes on. */
export const SHOW_MS = 2_200;
export const SHOW_SHORT_MS = 1_300;
/** Turn of somebody away for longer than `ABSENT_GRACE_MS`. */
export const AWAY_TURN_MS = 2_500;
/** Final screen (with the rematch) before the room scoreboard. */
export const FINAL_MS = 25_000;
/** Public log entries kept for the TV and the phones. */
export const LOG_SIZE = 12;
