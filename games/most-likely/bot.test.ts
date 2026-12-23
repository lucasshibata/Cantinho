import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot } from "./bot";
import game from "./server";

describe("most-likely bot", () => {
  it("votes for a participant once per round, and not for itself when others exist", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    game.onStart(room);
    game.onHostInput?.(room, { type: "start", deck: "classic" });
    const ids = ["h", "b"];
    const plan = decideBot(room.state, "b", ids, () => room.random());
    expect(plan?.input).toEqual({ type: "vote", targetId: "h" });
    room.state.votes["b"] = "h";
    expect(decideBot(room.state, "b", ids, () => room.random())).toBeNull();
  });

  it("does nothing outside the voting phase", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    game.onStart(room);
    game.onHostInput?.(room, { type: "start", deck: "classic" });
    room.state.phase = "reveal";
    expect(decideBot(room.state, "b", ["h", "b"], () => room.random())).toBeNull();
  });

  it("plays every round of a match with only bots and scores everyone", () => {
    const room = createTestRoom(game, [makeBot("a"), makeBot("b"), makeBot("c"), makeBot("d")], {
      seed: 5,
    });
    simulateWithBots(game, room, { maxMs: 1_000 });
    expect(room.state.phase).toBe("setup"); // bots never choose the pack
    game.onHostInput?.(room, { type: "start", deck: "adult" });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(Object.keys(room.endedWith ?? {}).sort()).toEqual(["a", "b", "c", "d"]);
    expect(Object.values(room.endedWith ?? {}).some((points) => points > 0)).toBe(true);
  });

  it("ends the voting early once every bot and the human have voted", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")], { seed: 2 });
    game.onHostInput?.(room, { type: "start", deck: "classic" });
    simulateWithBots(game, room, {
      maxMs: 25_000,
      onStep: () => {
        if (room.state.phase === "voting" && !("h" in room.state.votes)) {
          game.onInput(room, makePlayer("h"), { type: "vote", targetId: "b" });
        }
      },
    });
    expect(room.state.round).toBeGreaterThan(1);
  });
});
