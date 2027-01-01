/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { chooseInput, decideBot } from "./bot";
import { CARD_SHOW_MS } from "./constants";
import game from "./server";
import { Table } from "./test-helpers";

const choice = (t: Table, id = "b") => chooseInput(t.state, t.ctx(), t.survivor(id));

describe("bots", () => {
  it("play whole matches to the end", { timeout: 30_000 }, () => {
    const results: Record<string, number> = {};
    for (let seed = 1; seed <= 20; seed++) {
      const room = createTestRoom(
        game,
        ["a", "b", "c", "d"].map((id) => makeBot(id)),
        { seed },
      );
      simulateWithBots(game, room, { maxMs: 60 * 60_000 });
      expect(room.endedWith).not.toBeNull();
      const result = String(room.state.result);
      results[result] = (results[result] ?? 0) + 1;
    }
    // Good enough to show the whole mission, victory included.
    expect(results.won ?? 0).toBeGreaterThan(0);
  });

  it("wait for the person to start, and never become who starts", () => {
    const room = createTestRoom(game, [makeBot("b"), makePlayer("a", { isVip: true })]);
    game.onStart(room);
    expect(room.state.phase).toBe("setup");
    room.setPlayers([makeBot("b"), makePlayer("a", { connected: false })]);
    game.onInput(room, makeBot("b"), { type: "start" });
    expect(room.state.phase).toBe("setup");
  });

  it("end the match when the last person leaves", () => {
    const person = makePlayer("a", { isVip: true });
    const room = createTestRoom(game, [person, makeBot("b")]);
    game.onStart(room);
    game.onInput(room, person, { type: "setup_step", step: "characters" });
    game.onInput(room, person, { type: "start" });
    room.setPlayers([makeBot("b")]);
    game.onPlayerLeave(room, person, "left");
    expect(room.endedWith).not.toBeNull();
  });

  it("revive first, then fight, and accept what is offered", () => {
    const t = new Table(2).start().kitted().quiet().turn("b");
    const walker = t.zombie("walker", "school");
    expect(choice(t)).toMatchObject({ type: "attack", target: walker.id });
    Object.assign(t.survivor("a"), { status: "down", health: 0, downRound: 1, falls: 1 });
    expect(choice(t)).toEqual({ type: "revive", targetId: "a" });

    const other = new Table(2).start().kitted().quiet().turn("b");
    other.do("a", { type: "give", item: other.held("a", "bandage").id, toId: "b" });
    expect(choice(other)).toMatchObject({ type: "answer", accept: true });
  });

  it("give time for a drawn card to be seen", () => {
    const t = new Table(2).start().quiet().turn("b");
    const plain = decideBot(t.state, t.ctx(), "b")!;
    t.state.log.push({
      type: "searched",
      playerId: "a",
      place: "school",
      items: ["axe"],
      seq: ++t.state.logSeq,
    });
    const after = decideBot(t.state, t.ctx(), "b")!;
    expect(after.key).toBe(plain.key);
    expect(after.delayMs).toBe(plain.delayMs + CARD_SHOW_MS);
    for (const place of ["school", "classroom"] as const)
      t.state.log.push({
        type: "zombie_card",
        reason: "house",
        playerId: "a",
        place,
        card: "silence",
        danger: 1,
        zombies: {},
        seq: ++t.state.logSeq,
      });
    expect(decideBot(t.state, t.ctx(), "b")!.delayMs).toBe(plain.delayMs + 2 * CARD_SHOW_MS);
  });

  it("never shoot where a friend may be hit", () => {
    const t = new Table(2).start().kitted().quiet().turn("b");
    t.zombie("walker", "school");
    const shotgun = t.item("b", "shotgun");
    expect(choice(t)).not.toMatchObject({ item: shotgun.id });
  });
});
