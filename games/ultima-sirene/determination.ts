/** Determination: at the first delivery of the mission the match stops and everybody alive picks a bonus. */
import { DEFAULT_PERK, PERK_HEALTH, PERK_MS, type PerkId } from "./constants";
import type { State, Survivor } from "./types";
import { isHere, log, survivorOf, type Ctx } from "./world";

function give(state: State, s: Survivor, perk: PerkId): void {
  s.perk = perk;
  if (perk === "health") {
    s.maxHealth += PERK_HEALTH;
    if (s.status === "standing") s.health += PERK_HEALTH;
  }
  log(state, { type: "perk", playerId: s.playerId, perk });
}

/** Who can't answer doesn't hold the others: the default is theirs when nobody else is left. */
export function settlePerks(state: State, ctx: Ctx): void {
  const { determination } = state;
  if (!determination) return;
  determination.waiting = determination.waiting.filter((id) => {
    const s = survivorOf(state, id);
    return s !== undefined && s.perk === null;
  });
  const late = ctx.now >= determination.endsAt;
  if (!late && determination.waiting.some((id) => isHere(state, ctx, id))) return;
  for (const id of determination.waiting) {
    const s = survivorOf(state, id);
    if (s) give(state, s, DEFAULT_PERK);
  }
  state.determination = null;
  // The turn goes on from here.
  state.turnStartedAt = ctx.now;
  state.stepSeq++;
}

export function startDetermination(state: State, ctx: Ctx): void {
  const waiting = state.survivors.filter((s) => s.status !== "dead").map((s) => s.playerId);
  state.determination = { waiting, endsAt: ctx.now + PERK_MS };
  state.stepSeq++;
  log(state, { type: "determination" });
}

export function choosePerk(state: State, s: Survivor, perk: PerkId): string | null {
  if (!state.determination?.waiting.includes(s.playerId)) return "Você já escolheu";
  give(state, s, perk);
  return null;
}
