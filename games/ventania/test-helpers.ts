/** Shared by the tests: a match on the pure engine with hand-made situations. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { bundle } from "./bundle";
import type { Ctx } from "./network";
import { applyInput, createInitialState, handleTimeout, startMatch } from "./rules";
import type { Bundle, Command, Phase, State } from "./types";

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

export function match(seats = 3, seed = 1): Match {
  const random = seededRandom(seed);
  const state = createInitialState(
    Array.from({ length: seats }, (_, i) => `p${i}`),
    random,
  );
  const offline = new Set<string>();
  const ctx: Ctx = { now: 0, random, connected: (id) => !offline.has(id), paused: false };
  startMatch(state, ctx);
  let request = 0;
  return {
    state,
    ctx,
    offline,
    send: (playerId, command) =>
      applyInput(state, playerId, { ...command, reqId: `r${++request}` }, ctx, playerId),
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
