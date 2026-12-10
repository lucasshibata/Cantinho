import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot } from "./bot";
import { totalScore } from "./rules";
import game from "./server";

describe("bowling bot", () => {
  it("waits for its own turn", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    const s = room.state;
    s.phase = "aiming";
    s.turn = 0;
    expect(decideBot(s, "b", () => room.random())).toBeNull();
    s.turn = 1;
    expect(decideBot(s, "b", () => room.random())?.input.type).toBe("aim");
  });

  it("moves the ball first and then throws from where it put it", () => {
    const room = createTestRoom(game, [makeBot("b")]);
    const s = room.state;
    s.phase = "aiming";
    s.turn = 0;
    const aim = decideBot(s, "b", () => room.random());
    if (aim?.input.type !== "aim") throw new Error("expected an aim input");
    s.aim = aim.input.x;
    const throwPlan = decideBot(s, "b", () => room.random());
    expect(throwPlan?.input).toMatchObject({ type: "throw", aim: aim.input.x });
  });

  it("bowls ten frames alone and scores like a beginner or better", () => {
    const totals: number[] = [];
    for (let seed = 1; seed <= 5; seed++) {
      const room = createTestRoom(game, [makeBot("b")], { seed });
      simulateWithBots(game, room);
      expect(room.endedWith).not.toBeNull();
      totals.push(totalScore(room.state.players[0]?.rolls ?? []));
    }
    const average = totals.reduce((a, b) => a + b, 0) / totals.length;
    expect(average).toBeGreaterThan(40);
    expect(average).toBeLessThan(250);
  });

  it("takes turns with other bots until everybody is done", () => {
    const room = createTestRoom(game, [makeBot("a"), makeBot("b"), makeBot("c")], { seed: 9 });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(room.state.players.every((p) => p.rolls.length >= 10)).toBe(true);
  });
});
