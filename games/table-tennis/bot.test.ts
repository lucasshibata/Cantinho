import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot } from "./bot";
import { HIT_ZONE } from "./rules";
import game from "./server";

describe("table-tennis bot", () => {
  it("only acts when it is its turn to serve", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    room.state.phase = "serving";
    room.state.serverSide = 0;
    expect(decideBot(room.state, "b", () => room.random())).toBeNull();
    room.state.serverSide = 1;
    expect(decideBot(room.state, "b", () => room.random())?.input.type).toBe("swing");
  });

  it("times its swing so the ball is inside the hit zone", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const room = createTestRoom(game, [makePlayer("h"), makeBot("b")], { seed });
      const s = room.state;
      s.phase = "rally";
      // Ball flying towards the right end (the bot's side), still far away.
      s.ball = { x: 0.1, y: 0, vy: 0, dir: 1, speed: 0.8, fromX: 0 };
      const plan = decideBot(s, "b", () => room.random());
      if (!plan) continue; // a deliberate miss
      const x = s.ball.x + (s.ball.speed * plan.delayMs) / 1000;
      expect(1 - x).toBeLessThanOrEqual(HIT_ZONE);
    }
  });

  it("plays a full match against another bot and someone wins", () => {
    const room = createTestRoom(game, [makeBot("a"), makeBot("b")], { seed: 4 });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(room.state.winnerSide).not.toBeNull();
    expect(Math.max(...room.state.scores)).toBe(5);
  });

  it("is beatable: a player who always returns wins most of the time", () => {
    // A "perfect" opponent swings the moment the ball is in the zone.
    let humanWins = 0;
    const runs = 6;
    for (let seed = 1; seed <= runs; seed++) {
      const human = makePlayer("h");
      const room = createTestRoom(game, [human, makeBot("b")], { seed });
      simulateWithBots(game, room, {
        onStep: () => {
          const s = room.state;
          const side = s.playerIds.indexOf("h");
          if (s.phase === "serving" && s.serverSide === side) {
            game.onInput(room, human, { type: "swing", power: 0.7 });
          }
          const toward = s.ball.dir === 1 ? 1 : 0;
          const dist = toward === 0 ? s.ball.x : 1 - s.ball.x;
          if (s.phase === "rally" && toward === side && dist < HIT_ZONE * 0.5) {
            game.onInput(room, human, { type: "swing", power: 0.7 });
          }
        },
      });
      if (room.state.winnerSide === room.state.playerIds.indexOf("h")) humanWins++;
    }
    expect(humanWins).toBeGreaterThan(runs / 2);
  });
});
