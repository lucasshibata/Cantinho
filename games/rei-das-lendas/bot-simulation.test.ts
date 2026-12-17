import { createTestRoom, makeBot, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import game from "./server";
import type { State } from "./types";

/*
 * Whole matches played only by bots through the real runtime path (decideBot -> parseInput ->
 * onInput, timers included): the bot brain must never stall a match nor send refused inputs.
 */
describe("Rei das Lendas with bots only", () => {
  for (const seats of [2, 3, 4, 5, 6]) {
    it(`finishes ${seats}-seat matches`, { timeout: 60_000 }, () => {
      for (let seed = 1; seed <= 8; seed++) {
        const bots = Array.from({ length: seats }, (_, i) => makeBot(`b${i}`));
        const room = createTestRoom(game, bots, { seed: seed * 31 + seats });
        simulateWithBots(game, room, { maxMs: 60 * 60_000 });
        const state = room.state as State;
        expect(state.phase).toBe("final");
        expect(state.winnerIds.length).toBeGreaterThan(0);
        expect(room.endedWith).not.toBeNull();
        const refused = room.events.filter(
          (e) =>
            typeof e === "object" && e !== null && (e as { type?: unknown }).type === "rejected",
        );
        expect(refused).toEqual([]);
      }
    });
  }
});
