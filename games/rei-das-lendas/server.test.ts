/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import {
  AUTOPILOT_AFTER_MS,
  AUTOPILOT_STEP_MS,
  FINAL_MS,
  LAST_ROLL_MS,
  PICK_DONE_MS,
  PICK_MS,
  PICK_READY_MS,
} from "./constants";
import game from "./server";
import type { GameEvent } from "./types";

/** A match in the creature pick, before turn 1. */
function pickingRoom(n = 3) {
  const ids = ["a", "b", "c", "d", "e", "f"].slice(0, n);
  const r = createTestRoom(
    game,
    ids.map((id, i) => makePlayer(id, { isVip: i === 0 })),
    { seed: 9 },
  );
  game.onStart(r);
  return r;
}
type R = ReturnType<typeof pickingRoom>;
/** A match at turn 1 (nobody picked: random creatures). */
function room(n = 3): R {
  const r = pickingRoom(n);
  r.advance(PICK_READY_MS + PICK_MS + PICK_DONE_MS);
  return r;
}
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

describe("rei-das-lendas server", () => {
  it("is registered as a classic 2-6 player game with bots", () => {
    expect(game).toMatchObject({
      id: "rei-das-lendas",
      name: "Rei das Lendas",
      minPlayers: 2,
      maxPlayers: 6,
      soloPlayers: 4,
      category: "classic",
    });
    expect(game.decideBot).toBeDefined();
  });

  it("starts turn 1 on start and rejects out-of-turn inputs with an event", () => {
    const r = room();
    expect(r.state.turnNo).toBe(1);
    expect(events(r).map((e) => e.type)).toEqual(["pick_open", "turn_start"]);
    send(r, "b", { type: "roll" });
    expect(events(r).at(-1)).toMatchObject({
      type: "rejected",
      playerId: "b",
      message: "Não é a sua vez",
    });
    expect(game.getPlayerView(r, r.getPlayer("a")!).myTurn).toBe(true);
    expect(game.getHostView(r).deckCount).toBe(r.state.deck.length);
  });

  it("a connected human has no timer", () => {
    const r = room();
    r.advance(10 * 60_000);
    expect(r.state.turnId).toBe("a");
    expect(r.state.autopilotIds).toEqual([]);
  });

  it("a disconnected human on turn is played after the wait, then step by step, until reconnecting", () => {
    const r = room(3);
    drop(r, "a");
    r.advance(AUTOPILOT_AFTER_MS - 1);
    expect(r.state.rollsUsed).toBe(0);
    r.advance(1);
    expect(r.state.autopilotIds).toEqual(["a"]);
    expect(r.state.rollsUsed).toBe(1);
    r.advance(AUTOPILOT_STEP_MS);
    expect(r.state.turnId === "a" ? r.state.rollsUsed >= 1 : true).toBe(true);
    expect(game.getHostView(r).seats[0]!.autopilot).toBe(true);
    back(r, "a");
    expect(r.state.autopilotIds).toEqual([]);
    expect(game.getHostView(r).seats[0]!.autopilot).toBe(false);
  });

  it("the wait before the autopilot is the shared grace period", () => {
    expect(AUTOPILOT_AFTER_MS).toBe(ABSENT_GRACE_MS);
  });

  it("the host view says who is awaited and for how long; a reconnect clears it", () => {
    const r = room(3);
    expect(game.getHostView(r).absent).toBeNull();
    drop(r, "a");
    expect(game.getHostView(r).absent).toEqual({ playerId: "a", name: "a", inMs: ABSENT_GRACE_MS });
    r.advance(5_000);
    expect(game.getHostView(r).absent?.inMs).toBe(ABSENT_GRACE_MS - 5_000);
    back(r, "a");
    expect(game.getHostView(r).absent).toBeNull();
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(false);
  });

  it("after the grace the host shows 0 and the returning player gets a notice until their next input", () => {
    const r = room(3);
    drop(r, "a");
    r.advance(ABSENT_GRACE_MS);
    expect(game.getHostView(r).absent?.inMs).toBe(0);
    back(r, "a");
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(true);
    send(r, "a", { type: "roll" });
    expect(game.getPlayerView(r, r.getPlayer("a")!).autopilotNotice).toBe(false);
  });

  it("the autopilot always finishes the turn (the bot stub returns nothing: default actions)", () => {
    const r = room(3);
    drop(r, "a");
    r.advance(AUTOPILOT_AFTER_MS + AUTOPILOT_STEP_MS * 30);
    expect(r.state.turnId).not.toBe("a");
    expect(r.state.turnNo).toBeGreaterThan(1);
  });

  function rollThreeTimes(r: R) {
    send(r, "a", { type: "roll" });
    for (let i = 0; i < 2; i++) {
      send(r, "a", { type: "mark", index: 0, reroll: true });
      send(r, "a", { type: "roll" });
    }
    expect(r.state.rollsUsed).toBe(3);
  }
  const resolvedCount = (r: R) => events(r).filter((e) => e.type === "resolved").length;

  it("the last roll stays on the table for LAST_ROLL_MS, then resolves by itself", () => {
    const r = room();
    rollThreeTimes(r);
    r.advance(LAST_ROLL_MS - 1);
    expect(r.state.phase).toBe("rolling");
    expect(game.getHostView(r).preview).not.toBeNull();
    r.advance(1);
    expect(resolvedCount(r)).toBe(1);
    expect(r.state.phase).not.toBe("rolling");
  });

  it("the player may resolve the last roll earlier, and it does not resolve twice", () => {
    const r = room();
    rollThreeTimes(r);
    r.advance(1_000);
    send(r, "a", { type: "resolve" });
    r.advance(LAST_ROLL_MS * 2);
    expect(resolvedCount(r)).toBe(1);
  });

  it("dropping after the last roll does not hold the dice, and the grace only starts after them", () => {
    const r = room();
    rollThreeTimes(r);
    drop(r, "a");
    expect(game.getHostView(r).absent).toBeNull();
    r.advance(LAST_ROLL_MS);
    expect(resolvedCount(r)).toBe(1);
    expect(game.getHostView(r).absent).toMatchObject({ playerId: "a", inMs: ABSENT_GRACE_MS });
  });

  function setupYield(r: R) {
    r.state.spots.olimpo = "b";
    r.state.dice = ["smash", "1", "1", "2", "3", "heart"].map((face) => ({
      face: face as never,
      reroll: false,
    }));
    r.state.rollsUsed = 1;
    send(r, "a", { type: "resolve" });
    expect(r.state.phase).toBe("yield");
  }

  it("the leave/stay prompt has no time limit for a connected human", () => {
    const r = room(3);
    setupYield(r);
    r.advance(60 * 60_000);
    expect(r.state.phase).toBe("yield");
    expect(game.getPlayerView(r, r.getPlayer("b")!).mustYield).toBe(true);
    expect(events(r).some((e) => e.type === "yield_answered")).toBe(false);
  });

  it("an answer from the asked monster closes the prompt at once and cancels the timers", () => {
    const r = room(3);
    setupYield(r);
    send(r, "b", { type: "yield", leave: true });
    expect(r.state.phase).toBe("buying");
    expect(r.state.spots.olimpo).toBe("a");
    r.advance(60_000);
    expect(r.state.phase).toBe("buying");
  });

  it("an absent asked human is awaited for the grace period, then the bot brain answers", () => {
    const r = room(3);
    setupYield(r);
    drop(r, "b");
    expect(game.getHostView(r).absent).toEqual({ playerId: "b", name: "b", inMs: ABSENT_GRACE_MS });
    r.advance(ABSENT_GRACE_MS - 1);
    expect(r.state.phase).toBe("yield");
    r.advance(1);
    expect(r.state.phase).toBe("buying");
    expect(events(r).some((e) => e.type === "yield_answered" && e.playerId === "b")).toBe(true);
  });

  it("an asked human who comes back within the grace decides alone, with no time limit", () => {
    const r = room(3);
    setupYield(r);
    drop(r, "b");
    r.advance(ABSENT_GRACE_MS - 1);
    back(r, "b");
    expect(game.getHostView(r).absent).toBeNull();
    r.advance(60 * 60_000);
    expect(r.state.phase).toBe("yield");
    send(r, "b", { type: "yield", leave: false });
    expect(r.state.phase).toBe("buying");
  });

  it("final lasts FINAL_MS, then the room scoreboard has fame plus the winner bonus", () => {
    const r = room(2);
    r.state.monsters["a"]!.fame = 19;
    r.state.dice = ["1", "1", "1", "2", "3", "heart"].map((face) => ({
      face: face as never,
      reroll: false,
    }));
    r.state.rollsUsed = 1;
    send(r, "a", { type: "resolve" });
    expect(r.state.phase).toBe("final");
    expect(r.endedWith).toBeNull();
    expect(game.getHostView(r).nextInMs).toBe(FINAL_MS);
    r.advance(FINAL_MS);
    expect(r.endedWith).toEqual({ a: 20 + 5, b: 0 });
  });

  it("a player who leaves for good is removed; the match goes on while a human remains", () => {
    const r = room(3);
    const leaver = r.getPlayer("a")!;
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, leaver, "left");
    expect(r.state.monsters["a"]!.removed).toBe(true);
    expect(r.state.turnId).toBe("b");
    expect(r.endedWith).toBeNull();
    const b = r.getPlayer("b")!;
    r.setPlayers(r.players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(r, b, "left");
    expect(r.state.phase).toBe("final");
    r.advance(FINAL_MS);
    expect(r.endedWith).not.toBeNull();
  });

  it("when no human is left the game closes at once as abandoned", () => {
    const r = createTestRoom(game, [makePlayer("a"), makeBot("bot"), makeBot("bot2")], { seed: 2 });
    game.onStart(r);
    const leaver = r.getPlayer("a")!;
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, leaver, "left");
    expect(r.endedWith).not.toBeNull();
    expect(r.state.endReason).toBe("abandoned");
  });
});
