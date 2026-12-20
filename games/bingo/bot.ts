import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { BOT_CLAIM_MAX_MS, BOT_CLAIM_MIN_MS } from "./constants";
import { canClaim, hasCompleteCard, type State } from "./rules";
import type { Input } from "./types";

/*
 * Cérebro do bot do Bingo: ele não sorteia (o globo é da TV/VIP) nem marca. Só grita BINGO
 * quando uma cartela dele completa o prêmio atual, depois de um tempo de reação humano
 * (sorteado uma vez por situação). Nunca grita falso.
 */
export function decideBot(
  state: State,
  botId: string,
  now: number,
  random: () => number,
): BotPlan<Input> | null {
  if (state.ended || state.phase !== "playing") return null;
  if (!hasCompleteCard(state, botId) || !canClaim(state, botId, now)) return null;
  const key = `${state.stage}:${state.globe.drawn.length}`;
  const roll = rollOnce(state, `${botId}:${key}:claim`, random);
  return {
    key,
    delayMs: between(BOT_CLAIM_MIN_MS, BOT_CLAIM_MAX_MS, roll),
    input: { type: "claim" },
  };
}
