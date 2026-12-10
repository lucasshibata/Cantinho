import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { DECK } from "./deck";
import { isLockedOut, topCard } from "./rules";
import type { Input, State } from "./types";

/** Bot tuning: how long it takes to spot the common symbol, in ms. */
export const BOT_FIND_MIN_MS = 3_000;
export const BOT_FIND_MAX_MS = 8_000;
/** Chance of tapping a wrong symbol (and being locked out for a moment). */
export const BOT_MISTAKE_RATE = 0.08;

/** The symbol printed on both cards (any two cards share exactly one). */
export function commonSymbol(cardA: number, cardB: number): number | null {
  const other = DECK[cardB] ?? [];
  return (DECK[cardA] ?? []).find((symbol) => other.includes(symbol)) ?? null;
}

/**
 * A bot looks for the common symbol between its top card and the center. The reaction time
 * is drawn once per center card (`seq`), so several bots race each other like people would.
 */
export function decideBot(
  state: State,
  botId: string,
  now: number,
  random: () => number,
): BotPlan<Input> | null {
  if (state.phase !== "playing") return null;
  const mine = topCard(state, botId);
  if (mine === null || isLockedOut(state, botId, now)) return null;
  const right = commonSymbol(mine, state.center);
  if (right === null) return null;

  const key = `${state.seq}:${mine}:${state.lockedUntil[botId] ?? 0}`;
  const mistake = rollOnce(state, `${botId}:${key}:err`, random) < BOT_MISTAKE_RATE;
  const wrong = (DECK[mine] ?? []).filter((symbol) => symbol !== right);
  const pickWrong = wrong[Math.floor(rollOnce(state, `${botId}:${key}:w`, random) * wrong.length)];
  const symbol = mistake && pickWrong !== undefined ? pickWrong : right;
  const find = rollOnce(state, `${botId}:${key}:find`, random);
  return {
    key,
    delayMs: between(BOT_FIND_MIN_MS, BOT_FIND_MAX_MS, find),
    input: { type: "pick", symbol, seq: state.seq },
  };
}
