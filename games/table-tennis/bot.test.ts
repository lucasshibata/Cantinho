import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot, relativeQuatFor } from "./bot";
import { PHYSICS_DT, POINTS_TO_WIN, WIN_BY } from "./config";
import { positionFor } from "./paddle";
import game from "./server";

describe("table-tennis bot", () => {
  it("relativeQuatFor is the inverse of the paddle mapping", () => {
    for (const side of [0, 1] as const) {
      for (const [lx, lz] of [
        [-1.6, 0],
        [-1.45, 0.4],
        [-1.35, -0.7],
      ] as const) {
        const pos = positionFor(side, relativeQuatFor(lx, lz), 0.2);
        const m = side === 0 ? 1 : -1;
        expect(m * pos[0]).toBeCloseTo(lx, 5);
        expect(m * pos[2]).toBeCloseTo(lz, 5);
      }
    }
  });

  it("serves only when it is its turn, after a pause", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    room.state.phase = "serving";
    room.state.serverSide = 0;
    expect(decideBot(room.state, "b", () => room.random())?.input.type).toBe("pose");
    room.state.serverSide = 1;
    const plan = decideBot(room.state, "b", () => room.random());
    expect(plan?.input.type).toBe("serve");
    expect(plan?.delayMs).toBeGreaterThan(0);
  });

  it("only sends valid inputs", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")], { seed: 3 });
    room.state.phase = "rally";
    room.state.ball.lastHitBy = 0;
    room.state.ball.bounces = [0, 1];
    room.state.ball.pos = [0.4, 0.3, 0.1];
    room.state.ball.vel = [3, 0, 0];
    const plan = decideBot(room.state, "b", () => room.random());
    expect(plan).not.toBeNull();
    expect(game.parseInput(plan?.input)).not.toBeNull();
  });

  it("idles (paused or over)", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    room.state.phase = "paused";
    expect(decideBot(room.state, "b", () => 0.5)).toBeNull();
  });

  it("plays full matches against another bot and someone wins", () => {
    let total = 0;
    for (const seed of [1, 2, 3]) {
      const room = createTestRoom(game, [makeBot("a"), makeBot("b")], { seed });
      const elapsed = simulateWithBots(game, room, { maxMs: 20 * 60_000 });
      total += elapsed;
      expect(room.endedWith).not.toBeNull();
      const [a, b] = room.state.scores;
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(POINTS_TO_WIN);
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(WIN_BY);
      expect(room.state.winnerSide).toBe(a > b ? 0 : 1);
      expect(room.state.steps).toBeGreaterThan(0);
    }
    expect(PHYSICS_DT).toBeGreaterThan(0);
    expect(total / 3).toBeLessThan(20 * 60_000);
  });
});
