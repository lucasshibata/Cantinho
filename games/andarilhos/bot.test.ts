import { createTestRoom, makeBot, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { DOUBLE_MIN_PLAYERS, PATH } from "./config";
import game from "./server";
import { IDS } from "./test-helpers";

/** Plays a whole match; returns how many times somebody left a shared stop and a shared inn. */
function play(n: number, seed: number): { stop: number; inn: number } {
  const room = createTestRoom(game, IDS.slice(0, n).map((id) => makeBot(id)), { seed });
  const last = new Map<string, number>();
  // Collected instead of asserted at every step: `expect` is slow.
  const broken = new Set<string>();
  /** Who is at each position, in the order they got there. */
  const arrivals = new Map<number, string[]>();
  const shared = { stop: 0, inn: 0 };
  const leaves = (id: string, from: number) => {
    const order = arrivals.get(from) ?? [];
    const kind = PATH[from]?.kind;
    if (order.length > 1 && kind !== "village") {
      const inn = kind === "inn";
      shared[inn ? "inn" : "stop"]++;
      if (order.at(inn ? -1 : 0) !== id) broken.add(`left ${kind} out of order`);
    }
    arrivals.set(from, order.filter((other) => other !== id));
  };
  simulateWithBots(game, room, {
    maxMs: 3_600_000,
    onStep() {
      const taken = new Map<number, number>();
      for (const seat of room.state.seats) {
        if (seat.coins < 0) broken.add("coins");
        if (seat.position < (last.get(seat.playerId) ?? 0)) broken.add("walked back");
        const from = last.get(seat.playerId) ?? 0;
        if (seat.position !== from) {
          leaves(seat.playerId, from);
          arrivals.set(seat.position, [...(arrivals.get(seat.position) ?? []), seat.playerId]);
        }
        last.set(seat.playerId, seat.position);
        taken.set(seat.position, (taken.get(seat.position) ?? 0) + 1);
      }
      for (const [position, count] of taken) {
        const space = PATH[position];
        if (space?.kind === "inn" || space?.kind === "village") continue;
        if (count > (space?.double && n >= DOUBLE_MIN_PLAYERS ? 2 : 1)) broken.add(`capacity at ${position}`);
      }
    },
  });
  expect([...broken]).toEqual([]);
  expect(room.endedWith, `${n} bots, seed ${seed}`).not.toBeNull();
  expect(room.events.some((e) => (e as { type: string }).type === "rejected")).toBe(false);
  return shared;
}

describe("partidas só com bots", () => {
  it.each([2, 3, 4, 5])("com %i jogadores terminam com o caminho válido", (n) => {
    const matches = [1, 2, 3, 4].map((seed) => play(n, seed));
    expect(matches.every((m) => m.inn > 0)).toBe(true);
    expect(matches.some((m) => m.stop > 0)).toBe(n >= DOUBLE_MIN_PLAYERS);
  }, 30_000);
});
