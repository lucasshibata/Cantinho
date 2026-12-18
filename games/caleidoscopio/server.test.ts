/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { AUTOPILOT_AFTER_MS, AUTOPILOT_MOVE_MS, FINAL_MS } from "./constants";
import { tilingMs } from "./rules";
import game from "./server";
import type { Color, GameEvent } from "./types";

function room(n = 2) {
  const ids = ["a", "b", "c", "d", "e", "f"].slice(0, n);
  const r = createTestRoom(game, ids.map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed: 9 });
  game.onStart(r);
  return r;
}
type R = ReturnType<typeof room>;
const send = (r: R, id: string, input: unknown) => {
  const parsed = game.parseInput(input);
  if (!parsed) throw new Error("bad input");
  const p = r.getPlayer(id);
  if (p) game.onInput(r, p, parsed);
};
const events = (r: R) => r.events as GameEvent[];
const setConnected = (r: R, id: string, connected: boolean) => {
  r.setPlayers(r.players.map((p) => (p.id === id ? { ...p, connected } : p)));
};
const drop = (r: R, id: string) => {
  setConnected(r, id, false);
  game.onPlayerLeave(r, r.getPlayer(id)!, "disconnected");
};
const back = (r: R, id: string) => {
  setConnected(r, id, true);
  game.onPlayerJoin(r, r.getPlayer(id)!);
};

function firstMove(r: R, id: string) {
  const view = game.getPlayerView(r, r.getPlayer(id)!);
  const option = view.options[0]!;
  return { source: option.source, color: option.color, target: "floor" as const };
}

describe("caleidoscopio server", () => {
  it("is registered as a classic 2-6 player game with bots", () => {
    expect(game).toMatchObject({
      id: "caleidoscopio",
      name: "Caleidoscópio",
      minPlayers: 2,
      maxPlayers: 6,
      soloPlayers: 3,
      category: "classic",
    });
    expect(game.decideBot).toBeDefined();
  });

  it("opens round 1 on start and rejects out-of-turn inputs with an event", () => {
    const r = room(3);
    expect(r.state.phase).toBe("playing");
    expect(events(r).map((e) => e.type)).toEqual(["round_start", "turn"]);
    send(r, "b", { type: "focus", source: 0, color: "red" });
    expect(events(r).at(-1)).toMatchObject({ type: "rejected", playerId: "b", message: "Não é a sua vez" });
    expect(game.getPlayerView(r, r.getPlayer("a")!).myTurn).toBe(true);
  });

  it("a connected human has no timer: nothing happens however long the wait", () => {
    const r = room(2);
    r.advance(10 * 60_000);
    expect(r.state.turnId).toBe("a");
    expect(r.state.autopilotIds).toEqual([]);
  });

  it("a disconnected human on turn is played by the autopilot after the wait, then faster", () => {
    const r = room(3);
    drop(r, "a");
    r.advance(AUTOPILOT_AFTER_MS - 1);
    expect(r.state.turnId).toBe("a");
    r.advance(1);
    expect(r.state.autopilotIds).toEqual(["a"]);
    expect(r.state.turnId).toBe("b");
    expect(events(r).some((e) => e.type === "took" && e.playerId === "a")).toBe(true);
    expect(game.getHostView(r).seats[0]!.autopilot).toBe(true);
    send(r, "b", { type: "take", ...firstMove(r, "b") });
    send(r, "c", { type: "take", ...firstMove(r, "c") });
    expect(r.state.turnId).toBe("a");
    r.advance(AUTOPILOT_MOVE_MS - 1);
    expect(r.state.turnId).toBe("a");
    r.advance(1);
    expect(r.state.turnId).not.toBe("a");
  });

  it("reconnecting leaves the autopilot and cancels the wait", () => {
    const r = room(2);
    drop(r, "a");
    r.advance(AUTOPILOT_AFTER_MS / 2);
    back(r, "a");
    r.advance(AUTOPILOT_AFTER_MS * 2);
    expect(r.state.turnId).toBe("a");
    expect(r.state.autopilotIds).toEqual([]);

    drop(r, "a");
    r.advance(AUTOPILOT_AFTER_MS);
    expect(r.state.autopilotIds).toEqual(["a"]);
    back(r, "a");
    expect(r.state.autopilotIds).toEqual([]);
  });

  it("the grace is the shared one and the host view counts it down", () => {
    expect(AUTOPILOT_AFTER_MS).toBe(ABSENT_GRACE_MS);
    const r = room(2);
    expect(game.getHostView(r).absent).toBeNull();
    drop(r, "a");
    expect(game.getHostView(r).absent).toEqual({ playerId: "a", name: "a", inMs: ABSENT_GRACE_MS });
    r.advance(4_000);
    expect(game.getHostView(r).absent?.inMs).toBe(ABSENT_GRACE_MS - 4_000);
    back(r, "a");
    expect(game.getHostView(r).absent).toBeNull();
  });

  it("the returning player gets a notice after the autopilot played, until their next input", () => {
    const r = room(2);
    drop(r, "a");
    r.advance(ABSENT_GRACE_MS);
    expect(game.getHostView(r).absent?.inMs ?? 0).toBe(0);
    back(r, "a");
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(true);
    send(r, "a", { type: "take", ...firstMove(r, "a") });
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(false);
  });

  it("no notice when the player returns before the autopilot played", () => {
    const r = room(2);
    drop(r, "a");
    r.advance(ABSENT_GRACE_MS / 2);
    back(r, "a");
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(false);
  });

  it("tiling lasts tilingMs, then the next round; a complete row ends the match; endGame after FINAL_MS", () => {
    const r = room(2);
    const s = r.state;
    s.factories = [["red"], [], [], [], []];
    s.center = [];
    s.bag = Array.from({ length: 40 }, () => "white" as Color);
    send(r, "a", { type: "take", source: 0, color: "red", target: 0 });
    expect(s.phase).toBe("tiling");
    expect(game.getHostView(r).nextInMs).toBe(tilingMs(2));
    r.advance(tilingMs(2) - 1);
    expect(s.phase).toBe("tiling");
    r.advance(1);
    expect(s.phase).toBe("playing");
    expect(s.round).toBe(2);
    expect(game.getHostView(r).nextInMs).toBeNull();

    s.boards["a"]!.wall[0] = [true, true, false, true, true];
    s.turnId = "a";
    s.factories = [["red"], [], [], [], []];
    s.center = [];
    send(r, "a", { type: "take", source: 0, color: "red", target: 0 });
    r.advance(tilingMs(2));
    expect(s.phase).toBe("final");
    expect(events(r).some((e) => e.type === "game_over")).toBe(true);
    expect(r.endedWith).toBeNull();
    expect(game.getHostView(r).nextInMs).toBe(FINAL_MS);
    r.advance(FINAL_MS);
    expect(Object.keys(r.endedWith ?? {}).sort()).toEqual(["a", "b"]);
    expect(r.endedWith?.["a"]).toBeGreaterThan(0);
  });

  it("a player who leaves for good is removed; below two seats the match ends", () => {
    const r = room(3);
    const leaver = r.getPlayer("a")!;
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, leaver, "left");
    expect(r.state.removedIds).toEqual(["a"]);
    expect(r.state.turnId).toBe("b");
    const b = r.getPlayer("b")!;
    r.setPlayers(r.players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(r, b, "left");
    expect(r.state.phase).toBe("final");
    expect(r.endedWith).toBeNull();
    r.advance(FINAL_MS);
    expect(r.endedWith).not.toBeNull();
  });

  it("when no human is left the game closes at once", () => {
    const r = createTestRoom(game, [makePlayer("a"), makeBot("bot")], { seed: 2 });
    game.onStart(r);
    const leaver = r.getPlayer("a")!;
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, leaver, "left");
    expect(r.endedWith).not.toBeNull();
  });
});
