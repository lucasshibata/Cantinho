import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  BOT_CALL_CHANCE,
  BOT_DENOUNCE_CHANCE,
  BOT_DENOUNCE_MAX_MS,
  BOT_DENOUNCE_MIN_MS,
  BOT_LATE_CALL_CHANCE,
  BOT_PLAY_MAX_MS,
  BOT_PLAY_MIN_MS,
} from "./constants";
import { cardPoints, isWild } from "./deck";
import { canCall, canDraw, catchableIds, playableCards, seatAfter } from "./rules";
import { COLORS, type Card, type Color, type Input, type State } from "./types";

/** The color the bot holds the most. */
export function favoriteColor(hand: readonly Card[], fallback: Color): Color {
  const count = (color: Color) => hand.filter((c) => c.color === color).length;
  return COLORS.reduce((best, c) => (count(c) > count(best) ? c : best), fallback);
}

/** Heavy cards first, wilds saved for last; action cards jump ahead when the next player is close to winning. */
export function chooseCard(playable: readonly Card[], nextCount: number): Card | null {
  const value = (card: Card): number => {
    if (isWild(card)) return card.kind === "wild4" && nextCount <= 2 ? 100 : -cardPoints(card);
    return cardPoints(card) + (nextCount <= 2 && card.kind !== "number" ? 50 : 0);
  };
  return playable.reduce<Card | null>((best, c) => (!best || value(c) > value(best) ? c : best), null);
}

function decideTurn(state: State, botId: string): Input {
  const hand = state.hands[botId] ?? [];
  const nextCount = state.hands[seatAfter(state, botId)]?.length ?? 0;
  const card = chooseCard(playableCards(state, botId), nextCount);
  if (!card) return { type: canDraw(state, botId) ? "draw" : "pass" };
  if (!isWild(card)) return { type: "play", cardId: card.id };
  const rest = hand.filter((c) => c.id !== card.id);
  return { type: "play", cardId: card.id, color: favoriteColor(rest, state.activeColor) };
}

/** Reads only the bot's own hand and what is public. */
export function decideBot(
  state: State,
  botId: string,
  now: number,
  random: () => number,
): BotPlan<Input> | null {
  if (state.phase !== "playing" || state.removedIds.includes(botId)) return null;
  const roll = (key: string) => rollOnce(state, `${botId}:${key}`, random);

  // Forgot to say it, but still remembers in time.
  const mine = state.windows[botId];
  if (mine !== undefined && canCall(state, botId, now)) {
    const key = `late:${mine}`;
    if (roll(key) < BOT_LATE_CALL_CHANCE) {
      return { key, delayMs: between(700, 2_500, roll(`${key}:t`)), input: { type: "call" } };
    }
  }

  const target = catchableIds(state, botId, now)[0];
  if (target) {
    const key = `catch:${target}:${state.windows[target]}`;
    if (roll(key) < BOT_DENOUNCE_CHANCE) {
      const delayMs = between(BOT_DENOUNCE_MIN_MS, BOT_DENOUNCE_MAX_MS, roll(`${key}:t`));
      return { key, delayMs, input: { type: "denounce" } };
    }
  }

  if (state.turnId !== botId) return null;
  const input = decideTurn(state, botId);
  const key = `turn:${state.turnSeq}:${state.drawnId ?? "-"}`;
  if (
    input.type === "play" &&
    (state.hands[botId]?.length ?? 0) === 2 &&
    canCall(state, botId, now) &&
    roll(`call:${state.turnSeq}`) < BOT_CALL_CHANCE
  ) {
    return { key: `${key}:call`, delayMs: between(500, 1_200, roll(`${key}:c`)), input: { type: "call" } };
  }
  return { key, delayMs: between(BOT_PLAY_MIN_MS, BOT_PLAY_MAX_MS, roll(`${key}:t`)), input };
}
