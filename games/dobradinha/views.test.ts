/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import game from "./server";

function startedRoom() {
  const room = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b"), makePlayer("c")], { seed: 4 });
  game.onStart(room);
  game.onInput(room, room.players[0]!, { type: "start" });
  return room;
}

describe("views", () => {
  it("the host view never carries cards of hands, draw pile or set-aside", () => {
    const room = startedRoom();
    const host = game.getHostView(room);
    const json = JSON.stringify(host);
    for (const id of room.players.map((p) => p.id)) {
      for (const c of room.state.hands[id] ?? []) {
        // a card id may legitimately show up only inside the public climb
        const inClimb = host.climb.some((r) => r.cards.some((x) => x.id === c.id));
        if (!inClimb) expect(json).not.toContain(`"${c.id}"`);
      }
    }
    expect(host.drawCount).toBe(room.state.drawPile.length);
    expect(host.seats.every((s) => s.handCount === 6)).toBe(true);
    expect(host).not.toHaveProperty("hands");
    expect(host).not.toHaveProperty("drawPile");
  });

  it("a player view has only the own hand and the draw count", () => {
    const room = startedRoom();
    const view = game.getPlayerView(room, room.players[1]!);
    expect(view.hand.map((c) => c.id).sort()).toEqual((room.state.hands["b"] ?? []).map((c) => c.id).sort());
    const json = JSON.stringify(view);
    for (const c of [...(room.state.hands["a"] ?? []), ...(room.state.hands["c"] ?? []), ...room.state.drawPile]) {
      expect(json).not.toContain(`"${c.id}"`);
    }
    expect(view.handLimit).toBe(6);
  });

  it("only the player on turn gets play options and actions", () => {
    const room = startedRoom();
    const turn = room.state.turnId;
    for (const p of room.players) {
      const v = game.getPlayerView(room, p);
      expect(v.myTurn).toBe(p.id === turn);
      expect(v.playOptions.length > 0).toBe(p.id === turn);
      expect(v.canTakePile).toBe(false);
    }
  });

  it("only the VIP can configure in setup; a spectator sees no hand", () => {
    const room = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
    game.onStart(room);
    expect(game.getPlayerView(room, room.players[0]!).canConfigure).toBe(true);
    expect(game.getPlayerView(room, room.players[1]!).canConfigure).toBe(false);
    const spectator = game.getPlayerView(room, makePlayer("z"));
    expect(spectator.spectator).toBe(true);
    expect(spectator.hand).toEqual([]);
  });

  it("falls back to the first connected human when the VIP is a bot-free absent", () => {
    const room = createTestRoom(game, [makePlayer("a", { isVip: true, connected: false }), makePlayer("b")]);
    game.onStart(room);
    expect(game.getPlayerView(room, room.players[1]!).canConfigure).toBe(true);
  });
});
