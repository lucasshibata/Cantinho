import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBotInput } from "./bot";
import { waitingOn as waitingOnIds } from "./rules";
import { FINAL_MS } from "./constants";
import game from "./server";
import type { PlayerView, State } from "./types";

function setup(ids: string[] = ["h1"], seed = 3) {
  const players = ids.map((id) => makePlayer(id));
  const room = createTestRoom(game, players, { seed });
  game.onStart(room);
  return { room, players };
}

/** Lets the bot brain play for the connected humans (they have no timers), advancing the clock otherwise. */
function runToEnd(
  room: ReturnType<typeof setup>["room"],
  players: ReturnType<typeof setup>["players"] = [],
  maxSteps = 60_000,
): void {
  for (let i = 0; i < maxSteps && room.endedWith === null; i++) {
    const state: State = room.state;
    const human = players.find((p) => {
      const seat = state.players[p.id];
      return seat && !seat.isBot && room.getPlayer(p.id)?.connected && waitingOnIds(state).includes(p.id);
    });
    const input = human ? decideBotInput(state, human.id, () => room.random()) : null;
    if (human && input) game.onInput(room, human, input);
    else room.advance(1000);
  }
}

describe("dungeon-brawl server wrapper", () => {
  it("fills the table with bots and has no timers", () => {
    const { room } = setup(["h1"]);
    expect(room.state.order).toHaveLength(3);
    expect(Object.values(room.state.players).filter((p) => p.isBot)).toHaveLength(2);
  });

  it("bots act on their own (ready up and play)", () => {
    const { room } = setup(["h1"]);
    room.advance(40_000);
    const botIds = room.state.order.filter((id) => room.state.players[id]?.isBot);
    for (const id of botIds) expect(room.state.ready).toContain(id);
  });

  it("has no timers: an idle connected human is waited for, however long it takes", () => {
    const { room } = setup(["h1"]);
    room.advance(3_600_000);
    expect(room.state.phase).toBe("setup");
    expect(room.state.ready).not.toContain("h1");
    expect(room.endedWith).toBeNull();
  });

  it("runs a full game to the end with one human", () => {
    const { room, players } = setup(["h1"]);
    runToEnd(room, players);
    expect(room.endedWith).not.toBeNull();
    expect(Object.keys(room.endedWith ?? {})).toEqual(["h1"]);
    const level = room.endedWith?.h1 ?? 0;
    expect(level).toBeGreaterThanOrEqual(1);
    expect(level).toBeLessThanOrEqual(10);
    expect(room.state.phase).toBe("final");
    expect(room.events.some((e) => (e as { type?: string }).type === "game_over")).toBe(true);
    const view = game.getHostView(room);
    expect(view.phase).toBe("final");
    expect(view.ranking).toHaveLength(3);
  });

  it("runs a full 3-human game", () => {
    const { room, players } = setup(["h1", "h2", "h3"], 11);
    runToEnd(room, players);
    expect(room.endedWith).not.toBeNull();
    expect(Object.keys(room.endedWith ?? {}).sort()).toEqual(["h1", "h2", "h3"]);
  });

  it("never leaks other hands to a player view", () => {
    const { room, players } = setup(["h1", "h2"]);
    const state: State = room.state;
    const mine = new Set(state.players.h1?.hand ?? []);
    const view = game.getPlayerView(room, players[0] as (typeof players)[number]);
    const json = JSON.stringify({ ...view, requirementNames: {} }); // class/race names are public
    expect(view.hand.map((h) => h.card.id).sort()).toEqual([...mine].sort());
    for (const id of state.players.h2?.hand ?? []) {
      if (!mine.has(id)) expect(json).not.toContain(`"${id}"`);
    }
    const host = JSON.stringify({ ...game.getHostView(room), requirementNames: {} });
    for (const id of [...mine, ...(state.players.h2?.hand ?? [])]) expect(host).not.toContain(`"${id}"`);
    const spectator = game.getPlayerView(room, makePlayer("ghost")) as PlayerView;
    expect(spectator.seated).toBe(false);
    expect(spectator.hand).toEqual([]);
  });

  it("keeps the state across a disconnection and marks autopilot meanwhile", () => {
    const { room, players } = setup(["h1", "h2"]);
    const h1 = players[0] as (typeof players)[number];
    const handBefore = [...(room.state.players.h1?.hand ?? [])];
    const stateRef = room.state;
    room.setPlayers([{ ...h1, connected: false }, players[1] as (typeof players)[number]]);
    game.onPlayerLeave(room, { ...h1, connected: false }, "disconnected");
    expect(game.getHostView(room).players.find((p) => p.id === "h1")?.autopilot).toBe(false);
    room.advance(ABSENT_GRACE_MS + 3000);
    expect(game.getHostView(room).players.find((p) => p.id === "h1")?.autopilot).toBe(true);
    room.setPlayers(players);
    game.onPlayerJoin(room, h1);
    expect(room.state).toBe(stateRef);
    expect(game.getHostView(room).players.find((p) => p.id === "h1")?.autopilot).toBe(false);
    expect(room.state.players.h1?.hand.length).toBeGreaterThanOrEqual(handBefore.length - 4);
    expect(game.getPlayerView(room, h1).seated).toBe(true);
  });

  it("a brief drop is not played: the bot waits for the grace, the TV counts it down, returning cancels", () => {
    const { room, players } = setup(["h1", "h2"]);
    const h1 = players[0] as (typeof players)[number];
    room.setPlayers([{ ...h1, connected: false }, players[1] as (typeof players)[number]]);
    game.onPlayerLeave(room, { ...h1, connected: false }, "disconnected");
    expect(game.getHostView(room).absent).toEqual({ playerId: "h1", name: "h1", inMs: ABSENT_GRACE_MS });
    room.advance(ABSENT_GRACE_MS - 1000);
    expect(room.state.ready).not.toContain("h1");
    expect(game.getHostView(room).absent?.inMs).toBe(1000);
    room.setPlayers(players);
    game.onPlayerJoin(room, h1);
    expect(game.getHostView(room).absent).toBeNull();
    expect(game.getPlayerView(room, h1).autopilotNotice).toBe(false);
    room.advance(ABSENT_GRACE_MS * 3);
    expect(room.state.ready).not.toContain("h1");
  });

  it("after the grace the autopilot plays for the human and the returning player is told", () => {
    const { room, players } = setup(["h1", "h2"]);
    const h1 = players[0] as (typeof players)[number];
    room.setPlayers([{ ...h1, connected: false }, players[1] as (typeof players)[number]]);
    game.onPlayerLeave(room, { ...h1, connected: false }, "disconnected");
    room.advance(ABSENT_GRACE_MS + 10_000);
    expect(room.state.ready).toContain("h1");
    expect(game.getHostView(room).players.find((p) => p.id === "h1")?.autopilot).toBe(true);
    room.setPlayers(players);
    game.onPlayerJoin(room, h1);
    expect(game.getPlayerView(room, h1).autopilotNotice).toBe(true);
    game.onInput(room, h1, { type: "equip", cardId: "nope" } as never);
    expect(game.getPlayerView(room, h1).autopilotNotice).toBe(false);
  });

  it("a disconnected human is played by the autopilot and the game still finishes", () => {
    const { room, players } = setup(["h1", "h2"], 5);
    const h2 = players[1] as (typeof players)[number];
    room.setPlayers([players[0] as (typeof players)[number], { ...h2, connected: false }]);
    game.onPlayerLeave(room, { ...h2, connected: false }, "disconnected");
    runToEnd(room, players);
    expect(room.endedWith).not.toBeNull();
  });

  it("human input is applied, invalid input is ignored", () => {
    const { room, players } = setup(["h1"]);
    const h1 = players[0] as (typeof players)[number];
    game.onInput(room, h1, { type: "kick_door" }); // wrong phase
    expect(room.state.phase).toBe("setup");
    game.onInput(room, h1, { type: "ready" });
    expect(room.state.ready).toContain("h1");
    expect(game.parseInput({ type: "kick_door" })).toEqual({ type: "kick_door" });
    expect(game.parseInput({ type: "hack" })).toBeNull();
    expect(game.getPlayerView(room, h1).canReady).toBe(false);
  });

  it("final phase: waits for the final screen, then ends the game with the human levels", () => {
    const { room, players } = setup(["h1", "h2"]);
    const h1 = players[0] as (typeof players)[number];
    room.state.phase = "final";
    room.state.winnerId = "h1";
    if (room.state.players.h1) room.state.players.h1.level = 7;
    if (room.state.players.h2) room.state.players.h2.level = 4;
    game.onPlayerJoin(room, h1);
    room.advance(FINAL_MS - 1);
    expect(room.endedWith).toBeNull();
    room.advance(2);
    expect(room.endedWith).toEqual({ h1: 7, h2: 4 });
  });

  it("ends the game when every human left", () => {
    const { room, players } = setup(["h1"]);
    room.setPlayers([]);
    game.onPlayerLeave(room, players[0] as (typeof players)[number], "left");
    expect(room.endedWith).toEqual({});
  });
});
