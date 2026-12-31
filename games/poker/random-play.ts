import { actionOptions } from "./betting";
import {
  LEVEL_MINUTES_CHOICES,
  MIN_STACK_IN_BB,
  SMALL_BLIND_CHOICES,
  STACK_CHOICES,
} from "./constants";
import { leaderId } from "./rules";
import { isPaused, seatOf } from "./state";
import type { Table } from "./test-helpers";
import type { Action, Input, Mode, PreAction } from "./types";

/* Random (legal and illegal) driving of a table, shared by the fuzz and the secrecy tests. */

const pick = <T>(random: () => number, items: readonly T[]): T =>
  items[Math.floor(random() * items.length)] as T;

function legalAction(t: Table, random: () => number): Action {
  const seat = seatOf(t.state, t.state.turnId as string);
  if (!seat) return { type: "fold" };
  const options = actionOptions(t.state, seat);
  const actions: Action[] = [options.canCheck ? { type: "check" } : { type: "call" }];
  if (!options.canCheck) actions.push({ type: "fold" });
  if (options.raise) {
    const { min, max, pot } = options.raise;
    const between = min + Math.floor(random() * (max - min + 1));
    actions.push({ type: "raise", to: pick(random, [min, pot, between]) }, { type: "all_in" });
  }
  return pick(random, actions);
}

function anyInput(t: Table, random: () => number): Input {
  const amount = Math.floor(random() * 3000) + 1;
  const action = pick<Action>(random, [
    { type: "fold" },
    { type: "check" },
    { type: "call" },
    { type: "all_in" },
    { type: "raise", to: amount },
  ]);
  return pick<Input>(random, [
    { type: "act", seq: t.state.turnSeq - (random() < 0.2 ? 1 : 0), action },
    { type: "pre", pre: pick<PreAction | null>(random, ["fold", "check_fold", "call_any", null]) },
    { type: "show" },
    { type: "rebuy" },
    { type: "rebuy" },
    { type: "sit_out" },
    { type: "sit_in" },
    { type: "sit_in" },
  ]);
}

export function setUp(t: Table, random: () => number, mode: Mode): void {
  const leader = t.players[0]?.id as string;
  const startingStack = pick(random, STACK_CHOICES);
  t.ok(leader, {
    type: "set_config",
    config: {
      mode,
      startingStack,
      smallBlind: pick(
        random,
        SMALL_BLIND_CHOICES.filter((s) => s * 2 * MIN_STACK_IN_BB <= startingStack),
      ),
      levelMinutes: pick(random, LEVEL_MINUTES_CHOICES),
      ante: random() < 0.5,
    },
  });
  t.ok(leader, { type: "start" });
}

/** One random thing happens. */
export function step(t: Table, random: () => number, newId: () => string): void {
  const { state } = t;
  t.now += Math.floor(random() * 2_000);
  const roll = random();
  const ids = t.players.map((p) => p.id);
  const id = pick(random, ids);
  const leader = leaderId(state, t.players) as string;
  if (roll < 0.45 && state.turnId && !isPaused(state)) {
    t.send(state.turnId, { type: "act", seq: state.turnSeq, action: legalAction(t, random) });
  } else if (roll < 0.66) {
    if (state.clock && state.clock.left === null && state.clock.kind !== "final") t.expire();
  } else if (roll < 0.86) {
    t.send(id, anyInput(t, random));
  } else if (roll < 0.9) {
    const type = state.leaderPaused
      ? "resume"
      : pick(random, ["pause", "resume", "resume"] as const);
    t.send(leader, { type });
  } else if (roll < 0.92) {
    t.tv(state.tvDown || random() < 0.5);
  } else if (roll < 0.945) {
    t.connect(id, !t.players.find((p) => p.id === id)?.connected);
  } else if (roll < 0.96) {
    t.join(random() < 0.5 && ids.length < 9 ? newId() : id);
  } else if (roll < 0.972) {
    if (ids.length > 2) t.leave(id);
  } else if (roll < 0.976) {
    t.send(leader, { type: "remove", playerId: id });
  } else if (roll < 0.978) {
    t.send(leader, { type: "end" });
  } else if (state.tvDown) {
    t.tv(true);
  }
}
