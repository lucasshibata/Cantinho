import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { HIT_ZONE, distanceToEnd, receiverSide, sideOf } from "./rules";
import type { Input, State } from "./types";

/** Bot tuning. */
/** Time the bot takes to serve once the ball is ready, in ms. */
export const BOT_SERVE_MIN_MS = 900;
export const BOT_SERVE_MAX_MS = 2_500;
/** Chance of missing a return on purpose (bad timing): makes the bot beatable. */
export const BOT_MISS_RATE = 0.18;
/** The bot swings when the ball is this far inside its zone (fraction of HIT_ZONE, early..late). */
export const BOT_HIT_MIN = 0.12;
export const BOT_HIT_MAX = 0.75;
/** Swing power range. */
const POWER_MIN = 0.45;
const POWER_MAX = 0.9;

/**
 * A bot serves after a short pause and returns the ball by swinging when it gets inside the
 * hit zone, at a random depth (early or late sends the ball to different sides). Sometimes it
 * "misjudges" the ball and does not swing at all. All draws are fixed per rally.
 */
export function decideBot(state: State, botId: string, random: () => number): BotPlan<Input> | null {
  const side = sideOf(state, botId);
  if (side === null) return null;

  if (state.phase === "serving") {
    if (state.serverSide !== side) return null;
    const key = `serve:${state.scores[0]}-${state.scores[1]}`;
    const t = rollOnce(state, `${botId}:${key}`, random);
    return { key, delayMs: between(BOT_SERVE_MIN_MS, BOT_SERVE_MAX_MS, t), input: swing(random, state, key) };
  }

  if (state.phase !== "rally" || receiverSide(state) !== side) return null;
  const key = `rally:${state.scores[0]}-${state.scores[1]}:${state.hits}`;
  if (rollOnce(state, `${botId}:${key}:miss`, random) < BOT_MISS_RATE) return null;

  // Wait until the ball is `target` away from the bot's end, then swing.
  const target = between(BOT_HIT_MIN, BOT_HIT_MAX, rollOnce(state, `${botId}:${key}:at`, random)) * HIT_ZONE;
  const remaining = distanceToEnd(state, side) - target;
  const speed = Math.max(0.05, state.ball.speed);
  const delayMs = Math.max(0, (remaining / speed) * 1000);
  return { key, delayMs, input: swing(random, state, key) };
}

function swing(random: () => number, state: State, key: string): Input {
  const t = rollOnce(state, `${key}:power`, random);
  return { type: "swing", power: between(POWER_MIN, POWER_MAX, t) };
}
