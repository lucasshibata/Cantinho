import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot } from "./bot";
import game from "./server";
import { applyInput } from "./rules";
import { cards, makeCtx, playingState } from "./test-helpers";

const climb = (value: number) => [
  { playerId: "b", cards: [], wildValue: null, baseValue: value, resultValue: value, doubled: false, opened: false, special: null },
];

describe("dobradinha bot", () => {
  it("opens with the lowest single", () => {
    const s = playingState(["a", "b"], { a: cards("n9-0", "n4-0", "n7-0", "wild-0") });
    const plan = decideBot(s, "a", seed);
    expect(plan?.input).toEqual({ type: "play", cardIds: ["n4-0"] });
  });

  it("plays the lowest valid card and avoids doubling when it can", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0", "n6-0", "n9-0") });
    s.climb = climb(5);
    s.currentValue = 5;
    expect(decideBot(s, "a", seed)?.input).toEqual({ type: "play", cardIds: ["n6-0"] });
  });

  it("saves wilds: normal first, then skip, then wild, then take the pile", () => {
    const s = playingState(["a", "b"], { a: cards("n3-0", "wild-0", "skip-0") });
    s.climb = climb(9);
    s.currentValue = 9;
    expect(decideBot(s, "a", seed)?.input).toEqual({ type: "play", cardIds: ["skip-0"] });
    s.hands["a"] = cards("n3-0", "wild-0");
    const wild = decideBot(s, "a", seed)?.input;
    expect(wild).toMatchObject({ type: "play", cardIds: ["wild-0"], wildValue: 10 });
    s.hands["a"] = cards("n3-0");
    expect(decideBot(s, "a", seed)?.input).toEqual({ type: "take_pile" });
  });

  it("always draws, then ends the turn", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0", "n6-0"), b: [] }, cards("n2-0", "n3-0"));
    applyInput(s, "a", { type: "play", cardIds: ["n5-0"] }, makeCtx());
    expect(decideBot(s, "a", seed)?.input).toEqual({ type: "draw" });
    applyInput(s, "a", { type: "draw" }, makeCtx());
    expect(decideBot(s, "a", seed)?.input).toEqual({ type: "end_turn" });
  });

  it("waits when it is not its turn and keeps a stable key", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n6-0") });
    expect(decideBot(s, "b", seed)).toBeNull();
    const one = decideBot(s, "a", seed);
    expect(decideBot(s, "a", seed)).toEqual(one);
  });

  it("plays whole matches by itself (2 to 6 seats) and ends the game", () => {
    for (const seats of [2, 3, 4, 6]) {
      const players = Array.from({ length: seats }, (_, i) => makeBot(`bot${i}`));
      const room = createTestRoom(game, players, { seed: seats });
      simulateWithBots(game, room, { maxMs: 3_600_000 });
      expect(room.endedWith).not.toBeNull();
      expect(room.state.phase).toBe("final");
      expect(room.state.winnerIds.length).toBeGreaterThan(0);
      expect(Object.keys(room.endedWith ?? {}).sort()).toEqual(players.map((p) => p.id).sort());
    }
  });

  it("a human plus bots: the match waits for the human to start", () => {
    const room = createTestRoom(game, [makePlayer("h", { isVip: true }), makeBot("b1"), makeBot("b2")]);
    simulateWithBots(game, room, { maxMs: 60_000 });
    expect(room.state.phase).toBe("setup");
  });
});

function seed(): number {
  return 0.37;
}
