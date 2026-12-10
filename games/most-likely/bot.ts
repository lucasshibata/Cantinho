import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import type { State } from "./server";
import type { Input } from "./types";

/** Bot tuning: reaction time to vote, in ms (the vote lasts 20 s). */
export const BOT_VOTE_MIN_MS = 2_500;
export const BOT_VOTE_MAX_MS = 12_000;
/** Chance a bot goes with the round's "crowd favorite" (voting with the majority scores). */
export const BOT_CROWD_RATE = 0.6;

/**
 * A bot votes like a crowd: most of the time it picks the round's favorite (the same one for
 * every bot, so there is a majority to join), otherwise someone at random. It does not
 * vote for itself unless it is alone.
 */
export function decideBot(
  state: State,
  botId: string,
  participantIds: readonly string[],
  random: () => number,
): BotPlan<Input> | null {
  if (state.ended || state.phase !== "voting" || botId in state.votes) return null;
  if (participantIds.length === 0) return null;
  const key = `round:${state.round}`;
  const others = participantIds.filter((id) => id !== botId);
  const pool = others.length > 0 ? others : [botId];
  const favorite = participantIds[Math.floor(rollOnce(state, `${key}:fav`, random) * participantIds.length)];
  const crowd = rollOnce(state, `${botId}:${key}:crowd`, random) < BOT_CROWD_RATE;
  const randomPick = pool[Math.floor(rollOnce(state, `${botId}:${key}:any`, random) * pool.length)];
  const target = (crowd && favorite !== botId ? favorite : undefined) ?? randomPick;
  if (!target) return null;
  return {
    key,
    delayMs: between(BOT_VOTE_MIN_MS, BOT_VOTE_MAX_MS, rollOnce(state, `${botId}:${key}:think`, random)),
    input: { type: "vote", targetId: target },
  };
}
