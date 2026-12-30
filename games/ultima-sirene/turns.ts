/** Who plays when: the dice for the order, before the first round, and the turns of a round. */
import { ORDER_ROLL_MS, ORDER_SHOW_MS } from "./constants";
import type { State } from "./types";
import { log, rollDie, survivorOf, type Ctx } from "./world";

export function startOrder(state: State, ctx: Ctx): void {
  const ids = state.survivors.map((s) => s.playerId);
  state.phase = "order";
  state.order = { rolls: ids.map((playerId) => ({ playerId, dice: [] })), waiting: ids };
  state.endsAt = ctx.now + ORDER_ROLL_MS;
  state.stepSeq++;
}

/** Highest first, die by die. Who tied has the same dice so far. */
function compareDice(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (b[i] ?? 0) - (a[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** Once everybody rolled: ties roll again, only between them; without ties, the order is settled. */
export function settleOrder(state: State, ctx: Ctx): void {
  const { rolls, waiting } = state.order;
  if (waiting.length > 0) return;
  const tied = rolls.filter((r) => rolls.some((o) => o !== r && compareDice(o.dice, r.dice) === 0));
  state.order.waiting = tied.map((r) => r.playerId);
  if (tied.length === 0)
    state.turnOrder = [...rolls].sort((a, b) => compareDice(a.dice, b.dice)).map((r) => r.playerId);
  state.endsAt = ctx.now + (tied.length > 0 ? ORDER_ROLL_MS : ORDER_SHOW_MS);
  state.stepSeq++;
}

export function rollFor(state: State, ctx: Ctx, playerId: string): void {
  const roll = state.order.rolls.find((r) => r.playerId === playerId);
  if (!roll) return;
  const die = rollDie(ctx);
  roll.dice.push(die);
  state.order.waiting = state.order.waiting.filter((id) => id !== playerId);
  log(state, { type: "rolled", playerId, die });
  settleOrder(state, ctx);
}

/**
 * Gives the turn to the first one standing, in the order, who didn't play in this round (who was
 * revived too late for their place still plays). False when nobody is left.
 */
export function nextTurn(state: State, ctx: Ctx): boolean {
  const next = state.turnOrder.find((id) => {
    const s = survivorOf(state, id);
    return s?.status === "standing" && !s.done;
  });
  state.turn = next ?? null;
  if (next === undefined) return false;
  // No time limit: the moment only counts for who is disconnected.
  state.endsAt = null;
  state.turnStartedAt = ctx.now;
  state.stepSeq++;
  log(state, { type: "turn", playerId: next });
  return true;
}
