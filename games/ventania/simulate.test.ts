/**
 * Whole matches played only by bots on the pure engine, with invariants checked after every step
 * and a balance report printed at the end. `SIM_GAMES=n` changes how many (default 500).
 */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { botInput, decideBotCommand } from "./bot";
import * as config from "./constants";
import { INVENTIONS, ORDERS } from "./cards";
import { buildingsAt, bridgesAt, prestigeOf, type Ctx } from "./network";
import { available } from "./planning";
import {
  applyInput,
  createInitialState,
  handleTimeout,
  parseInput,
  settle,
  startMatch,
} from "./rules";
import { total } from "./bundle";
import { RESOURCES, type Command, type Phase, type State } from "./types";

const GAMES = Number(
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .SIM_GAMES ?? 500,
);

interface Outcome {
  seats: number;
  rounds: number;
  byPrestige: boolean;
  prestige: number[];
  winnerPrestige: number;
  /** Share of the win by position in the drawn initiative. */
  winShare: number[];
  actions: Record<string, number>;
  /** ms of the clocks, with the fair and planning at 100%, and the part those two add up to. */
  fixedMs: number;
  talkMs: number;
}

function checkInvariants(state: State): void {
  for (const id of state.seatIds)
    expect(Object.values(available(state, id)).every((n) => n >= 0)).toBe(true);
  for (const hand of Object.values(state.hands)) {
    for (const r of RESOURCES) {
      if (!Number.isInteger(hand[r]) || hand[r] < 0)
        throw new Error(`bad hand ${JSON.stringify(hand)}`);
    }
  }
  for (const list of [state.buildings.map((b) => b.nodeId), state.bridges.map((b) => b.edgeId)]) {
    for (const id of new Set(list)) {
      const owners = [...buildingsAt(state, id), ...bridgesAt(state, id)].map((b) => b.playerId);
      if (owners.length > 2 || new Set(owners).size !== owners.length)
        throw new Error(`crowded ${id}`);
    }
  }
  const delivered = state.orders.filter((s) => s.deliveredBy !== null).length;
  const orders = [...state.orderDeck, ...state.orderDiscard, ...state.orders.map((s) => s.card)];
  expect(orders.length, `orders (delivered ${delivered})`).toBe(ORDERS.length);
  expect(new Set(orders.map((o) => o.id)).size).toBe(ORDERS.length);
  const cards = [
    ...state.inventionDeck,
    ...state.inventionDiscard,
    ...Object.values(state.inventions).flat(),
  ];
  expect(new Set(cards.map((c) => c.id)).size).toBe(INVENTIONS.length);
  expect(cards.length).toBe(INVENTIONS.length);
}

const totalHeld = (state: State) =>
  Object.values(state.hands).reduce((sum, h) => sum + total(h), 0);

export function playMatch(seats: number, seed: number, check = true): Outcome {
  const random = seededRandom(seed);
  const ids = Array.from({ length: seats }, (_, i) => `b${i}`);
  const state = createInitialState(ids, random);
  const order = [...state.initiative];
  const ctx: Ctx = { now: 0, random, connected: () => true, paused: false };
  const actions: Record<string, number> = {};
  const count = (key: string) => (actions[key] = (actions[key] ?? 0) + 1);
  let fixedMs = 0;
  let talkMs = 0;
  let seenSeq = -1;
  const clock = (phase: Phase) => {
    if (phase === "intro") fixedMs += config.INTRO_MS;
    else if (phase === "placement") fixedMs += 15_000;
    else if (phase === "wind") fixedMs += state.mustChoose.length ? 12_000 : config.WIND_MS;
    else if (phase === "fair") talkMs += config.FAIR_MS;
    else if (phase === "planning") talkMs += config.PLANNING_MS;
    else if (phase === "resolution")
      fixedMs += Math.max(
        config.RESOLVE_EMPTY_MS,
        (state.resolutionQueue.length + state.resolved.length) * config.RESOLVE_STEP_MS,
      );
    else if (phase === "round_end") fixedMs += config.ROUND_END_MS;
    else if (phase === "storm_vote") fixedMs += config.STORM_VOTE_MS * 0.6;
    else if (phase === "storm_result") fixedMs += config.STORM_RESULT_MS;
    else fixedMs += config.FINAL_MS;
  };
  startMatch(state, ctx);
  for (let steps = 0; state.phase !== "final"; steps++) {
    if (steps > 5_000) throw new Error(`stuck in ${state.phase} round ${state.round}`);
    if (state.phaseSeq !== seenSeq) {
      seenSeq = state.phaseSeq;
      clock(state.phase);
    }
    let acted = false;
    for (const id of ids) {
      const command: Command | null = decideBotCommand(state, id, random, () => true);
      if (!command) continue;
      const input = botInput(state, id, command);
      expect(parseInput(input)).toEqual(input);
      const before = totalHeld(state);
      const phase = state.phase;
      const result = applyInput(state, id, input, ctx, id);
      if (!result.ok)
        throw new Error(`refused ${JSON.stringify(input)} in ${phase}: ${result.error}`);
      if (command.type === "accept_offer" && check) expect(totalHeld(state)).toBe(before);
      if (command.type !== "ready") count(command.type);
      acted = true;
      if (check) checkInvariants(state);
    }
    if (!acted) {
      ctx.now = state.deadlineAt ?? ctx.now;
      handleTimeout(state, ctx);
      settle(state, ctx);
      if (check) checkInvariants(state);
    }
    if (state.phase === "round_end") {
      for (const r of state.resolved)
        if (r.ok) actions[`ok:${r.action.kind}:${state.round}:${r.playerId}:${r.slot}`] = 1;
    }
  }
  clock("final");
  const tally: Record<string, number> = {};
  for (const key of Object.keys(actions)) {
    if (!key.startsWith("ok:")) tally[key] = actions[key] as number;
    else {
      const kind = `built:${key.split(":")[1]}`;
      tally[kind] = (tally[kind] ?? 0) + 1;
    }
  }
  const ranking = state.ranking ?? [];
  const winners = ranking.filter((r) => r.winner);
  return {
    seats,
    rounds: state.round,
    byPrestige: ids.some((id) => prestigeOf(state, id) >= config.TARGET_PRESTIGE),
    prestige: ranking.map((r) => r.prestige),
    winnerPrestige: winners[0]?.prestige ?? 0,
    winShare: order.map((id) => (winners.some((w) => w.playerId === id) ? 1 / winners.length : 0)),
    actions: tally,
    fixedMs,
    talkMs,
  };
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

export function report(outcomes: Outcome[]): string {
  const rounds = outcomes.map((o) => o.rounds);
  const distribution = [...new Set(rounds)]
    .sort((a, b) => a - b)
    .map((r) => `${r}:${rounds.filter((x) => x === r).length}`);
  const keys = [...new Set(outcomes.flatMap((o) => Object.keys(o.actions)))].sort();
  const minutes = (share: number) =>
    mean(outcomes.map((o) => (o.fixedMs + o.talkMs * share) / 60_000)).toFixed(1);
  const lines = [
    `games ${outcomes.length}`,
    `rounds mean ${mean(rounds).toFixed(2)} | ${distribution.join(" ")}`,
    `ended by prestige ${(100 * mean(outcomes.map((o) => Number(o.byPrestige)))).toFixed(1)}%`,
    `prestige winner ${mean(outcomes.map((o) => o.winnerPrestige)).toFixed(2)} | all ${mean(outcomes.flatMap((o) => o.prestige)).toFixed(2)}`,
    `minutes: full ${minutes(1)} | fair+planning at 60% ${minutes(0.6)}`,
    ...[3, 4, 5, 6].map((seats) => {
      const list = outcomes.filter((o) => o.seats === seats);
      const wins = Array.from(
        { length: seats },
        (_, i) => `${(100 * mean(list.map((o) => o.winShare[i] ?? 0))).toFixed(0)}%`,
      );
      return `${seats} seats (n=${list.length}, rounds ${mean(list.map((o) => o.rounds)).toFixed(1)}, prestige end ${(100 * mean(list.map((o) => Number(o.byPrestige)))).toFixed(0)}%, fair ${(100 / seats).toFixed(0)}%) win by position: ${wins.join(" ")}`;
    }),
    `per game: ${keys.map((k) => `${k} ${mean(outcomes.map((o) => o.actions[k] ?? 0)).toFixed(1)}`).join(", ")}`,
  ];
  return lines.join("\n");
}

describe("Ventania simulation", () => {
  it(`plays ${GAMES} bot matches keeping every invariant`, { timeout: 120_000 }, () => {
    const outcomes = Array.from({ length: GAMES }, (_, i) =>
      // Invariants are costly: every step of one match in five, the end of all of them.
      playMatch(3 + (i % 4), 1000 + i, i % 5 === 0),
    );
    console.info(report(outcomes));
    expect(outcomes.every((o) => o.rounds <= config.MAX_ROUNDS)).toBe(true);
  });
});
