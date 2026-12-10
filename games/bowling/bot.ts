import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { AIM_LIMIT, HOOK, currentPlayer } from "./rules";
import type { Input, State } from "./types";

/** Bot tuning. */
/** Time the bot "aims" before moving the ball, and before throwing it, in ms. */
export const BOT_AIM_MIN_MS = 1_200;
export const BOT_AIM_MAX_MS = 2_400;
export const BOT_THROW_MIN_MS = 1_200;
export const BOT_THROW_MAX_MS = 2_600;
/** Where the bot tries to hit: around the pocket (`POCKET_X` is 0.2 in rules.ts), with this error. */
const TARGET_X = 0.18;
const SKILL_ERROR = 0.16;
/** Chance of a bad throw (big error, maybe a gutter ball). */
export const BOT_BAD_THROW_RATE = 0.07;
const POWER_MIN = 0.55;
const POWER_MAX = 0.92;
const MAX_SPIN = 0.4;

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/**
 * On its turn a bot first moves the ball to a starting spot (so the TV shows it aiming) and
 * then throws it, aiming at the pocket with a little spin and some human-sized error.
 */
export function decideBot(state: State, botId: string, random: () => number): BotPlan<Input> | null {
  if (state.phase !== "aiming" || currentPlayer(state)?.id !== botId) return null;
  const turnKey = `${state.rollSeq}:${state.turn}`;
  const draw = (name: string): number => rollOnce(state, `${botId}:${turnKey}:${name}`, random);

  const side = draw("side") < 0.5 ? -1 : 1;
  const spin = between(-MAX_SPIN, MAX_SPIN, draw("spin"));
  const bad = draw("bad") < BOT_BAD_THROW_RATE;
  const error = between(-1, 1, draw("err")) * (bad ? SKILL_ERROR * 5 : SKILL_ERROR);
  const entry = side * TARGET_X + error;
  const aim = clamp(entry - spin * HOOK, -AIM_LIMIT, AIM_LIMIT);

  if (Math.abs(state.aim - aim) > 0.02) {
    return {
      key: `${turnKey}:aim`,
      delayMs: between(BOT_AIM_MIN_MS, BOT_AIM_MAX_MS, draw("aim-time")),
      input: { type: "aim", x: aim },
    };
  }
  return {
    key: `${turnKey}:throw`,
    delayMs: between(BOT_THROW_MIN_MS, BOT_THROW_MAX_MS, draw("throw-time")),
    input: { type: "throw", aim, power: between(POWER_MIN, POWER_MAX, draw("power")), spin },
  };
}
