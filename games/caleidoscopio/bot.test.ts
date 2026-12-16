/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { chooseBotMove, decideBot } from "./bot";
import { validateMove } from "./moves";
import game from "./server";
import { playingState } from "./test-helpers";

const seed = () => 0.42;

describe("caleidoscopio bot", () => {
  it("prefers completing a line", () => {
    const s = playingState(["a", "b"], [["red", "blue", "blue", "yellow"], ["black", "black", "white", "white"]]);
    s.boards["a"]!.lines[2] = { color: "blue", count: 1 }; // two more blues fill it
    s.boards["a"]!.wall[1]![0] = true; // and the blue cell (2, 0) would join a column of 3
    s.boards["a"]!.wall[3]![0] = true;
    expect(chooseBotMove(s, "a", seed)).toEqual({ source: 0, color: "blue", target: 2 });
  });

  it("avoids the floor when a line fits and always finds a legal move", () => {
    const s = playingState(["a", "b"], [["red", "red", "red", "red"]]);
    const move = chooseBotMove(s, "a", seed);
    expect(move).not.toBeNull();
    expect(move?.target).not.toBe("floor");
    expect(validateMove(s, "a", move!).ok).toBe(true);
  });

  it("falls back to the floor when no line accepts the stones", () => {
    const s = playingState(["a", "b"], [["red", "red", "red", "red"]]);
    for (let r = 0; r < 5; r++) s.boards["a"]!.wall[r]![(r + 2) % 5] = true; // red cells
    expect(chooseBotMove(s, "a", seed)).toEqual({ source: 0, color: "red", target: "floor" });
  });

  it("returns null with nothing on the table", () => {
    expect(chooseBotMove(playingState(["a", "b"], []), "a", seed)).toBeNull();
  });

  it("waits when it is not its turn and keeps a stable plan while the turn lasts", () => {
    const s = playingState(["a", "b"], [["red", "red", "blue", "blue"]]);
    expect(decideBot(s, "b", seed)).toBeNull();
    const one = decideBot(s, "a", () => 0.9);
    expect(decideBot(s, "a", () => 0.1)).toEqual(one);
    expect(one?.key).toBe("1:0");
    expect(one?.delayMs).toBeGreaterThanOrEqual(1_200);
    expect(one?.delayMs).toBeLessThanOrEqual(2_800);
    expect(one?.input).toMatchObject({ type: "take" });
    s.phase = "tiling";
    expect(decideBot(s, "a", seed)).toBeNull();
  });

  it("plays whole matches by itself (2 to 6 seats) through the room runtime", () => {
    for (const seats of [2, 3, 6]) {
      const players = Array.from({ length: seats }, (_, i) => makeBot(`bot${i}`));
      const room = createTestRoom(game, players, { seed: seats });
      simulateWithBots(game, room, { maxMs: 3_600_000 });
      expect(room.endedWith).not.toBeNull();
      expect(room.state.phase).toBe("final");
      expect(room.state.winnerIds.length).toBeGreaterThan(0);
      expect(Object.keys(room.endedWith ?? {}).sort()).toEqual(players.map((p) => p.id).sort());
    }
  }, 60_000);

  it("a human with bots: the human waits for their own turn (no timers for connected humans)", () => {
    const room = createTestRoom(game, [makePlayer("h", { isVip: true }), makeBot("b1")], { seed: 4 });
    simulateWithBots(game, room, { maxMs: 600_000 });
    expect(room.state.phase).toBe("playing");
    expect(room.state.turnId).toBe("h");
  });
});
