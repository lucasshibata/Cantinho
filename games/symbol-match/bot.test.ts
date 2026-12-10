import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { commonSymbol, decideBot } from "./bot";
import { DECK } from "./deck";
import { beginPlaying } from "./rules";
import game from "./server";

describe("symbol-match bot", () => {
  it("finds the one symbol two cards share", () => {
    for (const a of [0, 7, 30]) {
      for (const b of [1, 12, 25]) {
        const symbol = commonSymbol(a, b);
        expect(DECK[a]).toContain(symbol);
        expect(DECK[b]).toContain(symbol);
      }
    }
  });

  it("waits for the playing phase and for the lockout to end", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    expect(decideBot(room.state, "b", 0, () => room.random())).toBeNull();
    beginPlaying(room.state);
    expect(decideBot(room.state, "b", 0, () => room.random())).not.toBeNull();
    room.state.lockedUntil["b"] = 1000;
    expect(decideBot(room.state, "b", 500, () => room.random())).toBeNull();
  });

  it("empties its pile and wins when nobody else plays", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")], { seed: 3 });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(room.state.winnerId).toBe("b");
    expect(room.endedWith?.["b"]).toBeGreaterThan(room.endedWith?.["h"] ?? 0);
  });

  it("several bots race and exactly one empties the pile first", () => {
    const room = createTestRoom(game, [makeBot("a"), makeBot("b"), makeBot("c")], { seed: 11 });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(["a", "b", "c"]).toContain(room.state.winnerId);
  });
});
