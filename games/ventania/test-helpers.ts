/** Shared by the tests: a match on the pure engine with hand-made situations. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { bundle } from "./bundle";
import type { Ctx } from "./network";
import { applyInput, createInitialState, handleTimeout, startMatch } from "./rules";
import type { Bundle, Command, Phase, State, TurnSeconds } from "./types";

export interface Match {
  state: State;
  ctx: Ctx;
  offline: Set<string>;
  /** Sends a command with a fresh request id. */
  send(playerId: string, command: Command): ReturnType<typeof applyInput>;
  /** Lets clocks run out until the phase is reached. */
  until(phase: Phase): void;
  give(playerId: string, hand: Partial<Bundle>): void;
}

/** A match in the `turn` phase of its first player, with an empty log and empty hands. */
export function turnOf(
  seats = 3,
  seed = 1,
  time: TurnSeconds = 90,
): Match & { me: string; others: string[] } {
  const m = match(seats, seed, time);
  m.until("turn");
  const me = m.state.activeId as string;
  for (const id of m.state.seatIds) m.give(id, {});
  m.state.log = [];
  return { ...m, me, others: m.state.seatIds.filter((id) => id !== me) };
}

/** Makes the next dice come up as given. */
export function rig(m: Match, a: number, b: number): void {
  const rest = m.ctx.random;
  const queue = [a, b];
  m.ctx.random = () => {
    const die = queue.shift();
    return die === undefined ? rest() : (die - 0.5) / 6;
  };
}

export function match(seats = 3, seed = 1, time: TurnSeconds = 90): Match {
  const random = seededRandom(seed);
  const state = createInitialState(
    Array.from({ length: seats }, (_, i) => `p${i}`),
    random,
  );
  state.turnSeconds = time;
  const offline = new Set<string>();
  const ctx: Ctx = {
    now: 0,
    random,
    connected: (id) => !offline.has(id),
    nameOf: (id) => id,
    leaderId: "p0",
  };
  startMatch(state, ctx);
  let request = 0;
  return {
    state,
    ctx,
    offline,
    send: (playerId, command) =>
      applyInput(state, playerId, { ...command, reqId: `r${++request}` }, ctx),
    until(phase) {
      for (let i = 0; state.phase !== phase; i++) {
        if (i > 500) throw new Error(`never reached ${phase}`);
        ctx.now = state.deadlineAt ?? ctx.now;
        handleTimeout(state, ctx);
      }
    },
    give(playerId, hand) {
      state.hands[playerId] = bundle(hand);
    },
  };
}
