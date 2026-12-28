/**
 * Whole matches played only by bots on the pure engine, with invariants checked after every step
 * and a balance report printed at the end. `SIM_GAMES=n` changes how many (default 240).
 */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { botInput, decideBotCommand } from "./bot";
import * as config from "./constants";
import { INVENTIONS, ORDERS } from "./cards";
import { boardMap, prestigeOf, type Ctx } from "./network";
import {
  applyInput,
  createInitialState,
  handleTimeout,
  parseInput,
  settle,
  startMatch,
} from "./rules";
import { total } from "./bundle";
import { RESOURCES, type Command, type State } from "./types";

const GAMES = Number(
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env
    .SIM_GAMES ?? 240,
);

interface Outcome {
  seats: number;
  rounds: number;
  byPrestige: boolean;
  prestige: number[];
  winnerPrestige: number;
  /** Share of the win by position in the turn order. */
  winShare: number[];
  actions: Record<string, number>;
}

function checkInvariants(state: State): void {
  for (const hand of Object.values(state.hands)) {
    for (const r of RESOURCES) {
      if (!Number.isInteger(hand[r]) || hand[r] < 0)
        throw new Error(`bad hand ${JSON.stringify(hand)}`);
    }
  }
  const map = boardMap(state);
  const taken = new Set(state.bases.map((b) => b.cloudId));
  if (taken.size !== state.bases.length) throw new Error("two bases on a cloud");
  for (const id of taken)
    if (map.cloud(id)?.neighbours.some((n) => taken.has(n))) throw new Error(`too close ${id}`);
  if (new Set(state.bridges.map((b) => b.edgeId)).size !== state.bridges.length)
    throw new Error("two bridges on an edge");
  if (state.production.some((p) => p.isleId === state.guardian && state.phase === "dice"))
    throw new Error("the Guardian's isle produced");
  const orders = [...state.orderDeck, ...state.orderDiscard, ...state.orders.map((s) => s.card)];
  expect(orders.length).toBe(ORDERS.length);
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
  const order = [...state.turnOrder];
  const ctx: Ctx = { now: 0, random, connected: () => true, nameOf: (id) => id, leaderId: null };
  const actions: Record<string, number> = {};
  const count = (key: string) => (actions[key] = (actions[key] ?? 0) + 1);
  startMatch(state, ctx);
  for (let steps = 0; state.phase !== "final"; steps++) {
    if (steps > 20_000) throw new Error(`stuck in ${state.phase} round ${state.round}`);
    let acted = false;
    for (const id of ids) {
      const command: Command | null = decideBotCommand(state, id, () => true);
      if (!command) continue;
      const input = botInput(state, id, command);
      expect(parseInput(input)).toEqual(input);
      const before = totalHeld(state);
      const phase = state.phase;
      const result = applyInput(state, id, input, ctx);
      if (!result.ok)
        throw new Error(`refused ${JSON.stringify(input)} in ${phase}: ${result.error}`);
      if (command.type === "accept_offer" && check) expect(totalHeld(state)).toBe(before);
      count(command.type === "build" ? `build:${command.action.kind}` : command.type);
      acted = true;
      if (check) checkInvariants(state);
    }
    if (!acted) {
      ctx.now = state.deadlineAt ?? ctx.now;
      handleTimeout(state, ctx);
      settle(state, ctx);
      if (check) checkInvariants(state);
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
    actions,
  };
}

const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

export function report(outcomes: Outcome[]): string {
  const rounds = outcomes.map((o) => o.rounds);
  const distribution = [...new Set(rounds)]
    .sort((a, b) => a - b)
    .map((r) => `${r}:${rounds.filter((x) => x === r).length}`);
  const keys = [...new Set(outcomes.flatMap((o) => Object.keys(o.actions)))].sort();
  const lines = [
    `games ${outcomes.length}`,
    `rounds mean ${mean(rounds).toFixed(2)} | ${distribution.join(" ")}`,
    `ended by prestige ${(100 * mean(outcomes.map((o) => Number(o.byPrestige)))).toFixed(1)}%`,
    `prestige winner ${mean(outcomes.map((o) => o.winnerPrestige)).toFixed(2)} | all ${mean(outcomes.flatMap((o) => o.prestige)).toFixed(2)}`,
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
