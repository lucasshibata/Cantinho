import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import type { Input, State } from "./types";

/** Bot tuning: reaction time to pick a card, in ms. */
export const BOT_THINK_MIN_MS = 1_800;
export const BOT_THINK_MAX_MS = 6_000;
/** Two bots fighting each other: nobody wants to wait for them. */
const BOT_FIGHT_SPEED = 0.4;
/** Closer to 1 = picks cards at random; higher = leans on the biggest numbers first. */
const GREED = 1.6;

/**
 * Picks a card for a bot. It only looks at its own hand (the opponent's pick is secret):
 * it leans towards high numbers, but any card can be chosen so it is not predictable.
 */
export function decideBot(
  state: State,
  botId: string,
  random: () => number,
  onlyBots = false,
): BotPlan<Input> | null {
  if (state.phase !== "choosing" || botId in state.chosen) return null;
  const hand = [...(state.hands[botId] ?? [])].sort((a, b) => b.value - a.value);
  if (hand.length === 0) return null;
  const key = `fight:${state.fight}:round:${state.round}`;
  const pick = rollOnce(state, `${botId}:${key}:pick`, random);
  const card = hand[Math.min(hand.length - 1, Math.floor(pick ** GREED * hand.length))];
  if (!card) return null;
  const think = rollOnce(state, `${botId}:${key}:think`, random);
  return {
    key,
    delayMs: between(BOT_THINK_MIN_MS, BOT_THINK_MAX_MS, think) * (onlyBots ? BOT_FIGHT_SPEED : 1),
    input: { type: "play", cardId: card.id },
  };
}
