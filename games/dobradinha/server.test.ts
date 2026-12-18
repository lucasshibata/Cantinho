/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { AUTOPILOT_STEP_MS, FINAL_MS, REMOVE_AFTER_MS, ROUND_RESULT_MS } from "./constants";
import game from "./server";
import { cards } from "./test-helpers";
import type { GameEvent } from "./types";

function room(n = 3) {
  const ids = ["a", "b", "c", "d", "e", "f"].slice(0, n);
  const r = createTestRoom(game, ids.map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed: 9 });
  game.onStart(r);
  return r;
}
const send = (r: ReturnType<typeof room>, id: string, input: unknown) => {
  const parsed = game.parseInput(input);
  if (!parsed) throw new Error("bad input");
  const p = r.getPlayer(id);
  if (p) game.onInput(r, p, parsed);
};
const events = (r: ReturnType<typeof room>) => r.events as GameEvent[];

describe("dobradinha server", () => {
  it("is registered as a classic 2-6 player game with bots", () => {
    expect(game).toMatchObject({ id: "dobradinha", minPlayers: 2, maxPlayers: 6, soloPlayers: 4 });
    expect(game.decideBot).toBeDefined();
  });

  it("starts from the VIP, deals and announces the turn", () => {
    const r = room();
    send(r, "b", { type: "start" });
    expect(r.state.phase).toBe("setup");
    expect(events(r).some((e) => e.type === "rejected" && e.playerId === "b")).toBe(true);
    send(r, "a", { type: "set_options", options: { autoDraw: true, longMatch: false } });
    send(r, "a", { type: "start" });
    expect(r.state.phase).toBe("playing");
    expect(events(r).map((e) => e.type)).toEqual(expect.arrayContaining(["round_start", "turn"]));
  });

  it("emits a rejection and keeps the state on an illegal play", () => {
    const r = room();
    send(r, "a", { type: "start" });
    const turn = r.state.turnId;
    const other = ["a", "b", "c"].find((id) => id !== turn) as string;
    const before = JSON.stringify(r.state);
    send(r, other, { type: "take_pile" });
    expect(JSON.stringify(r.state)).toBe(before);
    expect(events(r).at(-1)).toMatchObject({ type: "rejected", playerId: other });
  });

  it("next round starts by the timer, with the remaining time in the views", () => {
    const r = room(2);
    send(r, "a", { type: "start" });
    const s = r.state;
    // force the round to finish: last card of the only one with cards
    s.drawPile = [];
    for (const id of ["a", "b"]) s.hands[id] = [];
    const turn = s.turnId;
    s.hands[turn] = cards("n5-0");
    send(r, turn, { type: "play", cardIds: ["n5-0"] });
    expect(s.phase).toBe("round_end");
    expect(game.getHostView(r).nextRoundInMs).toBe(ROUND_RESULT_MS);
    r.advance(5_000);
    expect(game.getHostView(r).nextRoundInMs).toBe(ROUND_RESULT_MS - 5_000);
    r.advance(ROUND_RESULT_MS);
    expect(s.phase).toBe("playing");
    expect(s.round).toBe(2);
  });

  it("next_round input skips the wait and the timer does not fire twice", () => {
    const r = room(2);
    send(r, "a", { type: "start" });
    const s = r.state;
    s.drawPile = [];
    for (const id of ["a", "b"]) s.hands[id] = [];
    s.hands[s.turnId] = cards("n5-0");
    send(r, s.turnId, { type: "play", cardIds: ["n5-0"] });
    send(r, "b", { type: "next_round" });
    expect(s.round).toBe(2);
    r.advance(ROUND_RESULT_MS * 2);
    expect(s.round).toBe(2);
  });

  it("final: after FINAL_MS ends the game with the points (min 0)", () => {
    const r = room(2);
    send(r, "a", { type: "start" });
    const s = r.state;
    s.round = s.totalRounds;
    s.drawPile = [];
    for (const id of ["a", "b"]) s.hands[id] = [];
    s.hands[s.turnId] = cards("n5-0");
    send(r, s.turnId, { type: "play", cardIds: ["n5-0"] });
    expect(s.phase).toBe("final");
    expect(events(r).some((e) => e.type === "game_over")).toBe(true);
    expect(r.endedWith).toBeNull();
    r.advance(FINAL_MS);
    expect(Object.keys(r.endedWith ?? {}).sort()).toEqual(["a", "b"]);
    expect(Object.values(r.endedWith ?? {}).every((v) => v >= 0)).toBe(true);
  });

  it("waits for a dropped player on turn, resumes on return, and removes after the limit", () => {
    const r = room(3);
    send(r, "a", { type: "start" });
    const turn = r.state.turnId;
    const absent = r.getPlayer(turn) as ReturnType<typeof makePlayer>;
    r.setPlayers(r.players.map((p) => (p.id === turn ? { ...p, connected: false } : p)));
    game.onPlayerLeave(r, { ...absent, connected: false }, "disconnected");
    expect(r.state.waitingSince).not.toBeNull();
    expect(game.getHostView(r).waitingForId).toBe(turn);
    r.advance(REMOVE_AFTER_MS + 1);
    const helper = r.players.find((p) => p.id !== turn) as ReturnType<typeof makePlayer>;
    expect(game.getPlayerView(r, helper).removableIds).toContain(turn);
    send(r, helper.id, { type: "remove_player", playerId: turn });
    expect(r.state.removedIds).toEqual([turn]);
    expect(r.state.turnId).not.toBe(turn);
    expect(r.state.waitingSince).toBeNull();

    // another one drops and returns in time
    const turn2 = r.state.turnId;
    r.setPlayers(r.players.map((p) => (p.id === turn2 ? { ...p, connected: false } : p)));
    game.onPlayerLeave(r, r.getPlayer(turn2)!, "disconnected");
    expect(r.state.waitingSince).not.toBeNull();
    r.setPlayers(r.players.map((p) => (p.id === turn2 ? { ...p, connected: true } : p)));
    game.onPlayerJoin(r, r.getPlayer(turn2)!);
    expect(r.state.waitingSince).toBeNull();
  });

  function dropTurnPlayer(r: ReturnType<typeof room>) {
    send(r, "a", { type: "start" });
    const turn = r.state.turnId;
    r.setPlayers(r.players.map((p) => (p.id === turn ? { ...p, connected: false } : p)));
    game.onPlayerLeave(r, r.getPlayer(turn)!, "disconnected");
    return turn;
  }
  const comeBack = (r: ReturnType<typeof room>, id: string) => {
    r.setPlayers(r.players.map((p) => (p.id === id ? { ...p, connected: true } : p)));
    game.onPlayerJoin(r, r.getPlayer(id)!);
  };

  it("does not play for a dropped player before the grace; the host view counts it down", () => {
    const r = room(3);
    const turn = dropTurnPlayer(r);
    expect(game.getHostView(r).absent).toEqual({ playerId: turn, name: turn, inMs: ABSENT_GRACE_MS });
    r.advance(ABSENT_GRACE_MS - 1);
    expect(r.state.turnId).toBe(turn);
    expect(r.state.autopilotIds).toEqual([]);
    expect(game.getHostView(r).absent?.inMs).toBe(1);
  });

  it("after the grace the bot brain plays step by step (act, then refill) and passes the turn", () => {
    const r = room(3);
    const turn = dropTurnPlayer(r);
    r.advance(ABSENT_GRACE_MS);
    expect(r.state.autopilotIds).toEqual([turn]);
    expect(events(r).some((e) => e.type === "played" || e.type === "pile_taken")).toBe(true);
    r.advance(AUTOPILOT_STEP_MS * 6);
    expect(r.state.turnId).not.toBe(turn);
    expect(game.getHostView(r).absent).toBeNull();
  });

  it("returning before the grace cancels the autopilot and shows no notice", () => {
    const r = room(3);
    const turn = dropTurnPlayer(r);
    r.advance(ABSENT_GRACE_MS / 2);
    comeBack(r, turn);
    r.advance(ABSENT_GRACE_MS * 2);
    expect(r.state.turnId).toBe(turn);
    expect(r.state.autopilotIds).toEqual([]);
    expect(game.getPlayerView(r, r.getPlayer(turn)!).autopilotNotice).toBe(false);
  });

  it("returning after the autopilot played gives a notice until their next input", () => {
    const r = room(3);
    const turn = dropTurnPlayer(r);
    r.advance(ABSENT_GRACE_MS);
    comeBack(r, turn);
    expect(game.getPlayerView(r, r.getPlayer(turn)!).autopilotNotice).toBe(true);
    send(r, turn, { type: "end_turn" });
    expect(game.getPlayerView(r, r.getPlayer(turn)!).autopilotNotice).toBe(false);
  });

  it("a player gone for REMOVE_AFTER_MS can be removed even when it is not their turn", () => {
    const r = room(3);
    const turn = dropTurnPlayer(r);
    r.advance(REMOVE_AFTER_MS + AUTOPILOT_STEP_MS * 8);
    const helper = r.players.find((p) => p.id !== turn && p.connected)!;
    expect(game.getPlayerView(r, helper).removableIds).toContain(turn);
    send(r, helper.id, { type: "remove_player", playerId: turn });
    expect(r.state.removedIds).toContain(turn);
    expect(r.state.autopilotIds).not.toContain(turn);
  });

  it("a player who leaves for good is removed at once; the match ends below two seats", () => {
    const r = room(2);
    send(r, "a", { type: "start" });
    const leaver = r.getPlayer("b")!;
    r.setPlayers(r.players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(r, leaver, "left");
    expect(r.state.phase).toBe("final");
    r.advance(FINAL_MS);
    expect(r.endedWith).not.toBeNull();
  });
});
