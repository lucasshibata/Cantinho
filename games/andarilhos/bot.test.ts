import { createTestRoom, makeBot, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { DOUBLE_MIN_PLAYERS, PATH } from "./config";
import game from "./server";
import { IDS } from "./test-helpers";

function play(n: number, seed: number): void {
  const room = createTestRoom(game, IDS.slice(0, n).map((id) => makeBot(id)), { seed });
  const last = new Map<string, number>();
  // Collected instead of asserted at every step: `expect` is slow.
  const broken = new Set<string>();
  simulateWithBots(game, room, {
    maxMs: 3_600_000,
    onStep() {
      const taken = new Map<number, number>();
      for (const seat of room.state.seats) {
        if (seat.coins < 0) broken.add("coins");
        if (seat.position < (last.get(seat.playerId) ?? 0)) broken.add("walked back");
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
}

describe("partidas só com bots", () => {
  it.each([2, 3, 4, 5])("com %i jogadores terminam com o caminho válido", (n) => {
    for (let seed = 1; seed <= 4; seed++) play(n, seed);
  }, 30_000);
});
