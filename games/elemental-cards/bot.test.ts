import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot, BOT_THINK_MAX_MS, BOT_THINK_MIN_MS } from "./bot";
import game from "./server";

describe("elemental-cards bot", () => {
  it("plays a card from its own hand within the thinking time", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    game.onStart(room);
    game.onHostInput?.(room, { type: "start" });
    const plan = decideBot(room.state, "b", () => room.random());
    expect(plan).not.toBeNull();
    expect(plan?.delayMs).toBeGreaterThanOrEqual(BOT_THINK_MIN_MS);
    expect(plan?.delayMs).toBeLessThanOrEqual(BOT_THINK_MAX_MS);
    const hand = room.state.hands["b"]?.map((c) => c.id) ?? [];
    expect(plan?.input.type === "play" && hand.includes(plan.input.cardId)).toBe(true);
  });

  it("keeps the same choice while thinking and does nothing once it has played", () => {
    const room = createTestRoom(game, [makePlayer("h"), makeBot("b")]);
    game.onStart(room);
    game.onHostInput?.(room, { type: "start" });
    const first = decideBot(room.state, "b", () => room.random());
    const again = decideBot(room.state, "b", () => room.random());
    expect(again).toEqual(first);
    room.state.chosen["b"] = first?.input.type === "play" ? first.input.cardId : "";
    expect(decideBot(room.state, "b", () => room.random())).toBeNull();
  });

  it("finishes a whole match by itself (bot vs bot) with a result", () => {
    const room = createTestRoom(game, [makePlayer("h1", { isBot: true }), makeBot("b")], { seed: 7 });
    game.onHostInput?.(room, { type: "start" });
    simulateWithBots(game, room);
    expect(room.endedWith).not.toBeNull();
    expect(Object.keys(room.endedWith ?? {}).sort()).toEqual(["b", "h1"]);
    // Nobody ran out of time: every pick was the bots' own.
    expect(room.state.history.every((r) => r.plays.every((p) => !p.auto))).toBe(true);
  });
});
