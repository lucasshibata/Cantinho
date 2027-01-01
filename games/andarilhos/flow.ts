import type { State } from "./state";
import type { Phase } from "./types";

/* Small pieces shared by `rules.ts` and `stops.ts`. */

export interface Ctx {
  now: number;
  random: () => number;
  leaderId: string | null;
}

export type Result = { ok: true } | { ok: false; error: string };
export const OK: Result = { ok: true };
export const refuse = (error: string): Result => ({ ok: false, error });

/** New step; `ms` null means it waits for a player. */
export function enter(state: State, phase: Phase, ms: number | null, ctx: Ctx): void {
  state.phase = phase;
  state.stepSeq++;
  state.stepStartedAt = ctx.now;
  state.endsAt = ms === null ? null : ctx.now + ms;
}
