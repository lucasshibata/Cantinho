/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { AUTOPILOT_AFTER_MS, FINAL_MS, MAX_SEATS, ROUND_RESULT_MS, TIMER_WARNING_MS } from "./constants";
import game from "./server";
import { meld } from "./test-helpers";
import type { GameEvent } from "./types";

function room(n = 2, seed = 5) {
  const ids = ["a", "b", "c", "d"].slice(0, n);
  const r = createTestRoom(game, ids.map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed });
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
const types = (r: R) => events(r).map((e) => e.type);

function started(options?: { turnSeconds: 30 | 60 | 90 | 120 | null; rounds: number }, n = 2): R {
  const r = room(n);
  if (options) send(r, "a", { type: "set_options", options: { ...options, botLevel: "easy" } });
  send(r, "a", { type: "start" });
  return r;
}

function setDisconnected(r: R, id: string, connected: boolean) {
  r.setPlayers(r.players.map((p) => (p.id === id ? { ...p, connected } : p)));
  if (connected) game.onPlayerJoin(r, r.getPlayer(id)!);
  else game.onPlayerLeave(r, r.getPlayer(id)!, "disconnected");
}

describe("tijolinhos server", () => {
  it("is registered as a classic 2-4 player game with bots", () => {
    expect(game).toMatchObject({ id: "tijolinhos", name: "Tijolinhos", minPlayers: 2, maxPlayers: MAX_SEATS, soloPlayers: 3 });
    expect(game.category).toBe("classic");
    expect(game.decideBot).toBeDefined();
    expect(game.onHostInput).toBeDefined();
  });

  it("starts from the VIP only, with options chosen in setup", () => {
    const r = room();
    send(r, "b", { type: "start" });
    expect(r.state.phase).toBe("setup");
    expect(events(r).at(-1)).toMatchObject({ type: "rejected", playerId: "b" });
    send(r, "a", { type: "set_options", options: { turnSeconds: 30, rounds: 2, botLevel: "hard" } });
    send(r, "a", { type: "start" });
    expect(r.state.phase).toBe("playing");
    expect(r.state.totalRounds).toBe(2);
    expect(types(r)).toEqual(expect.arrayContaining(["round_start", "turn"]));
    expect(game.getPlayerView(r, r.getPlayer("a")!).rack).toHaveLength(14);
  });

  it("rejects an illegal input and keeps the state", () => {
    const r = started();
    const off = r.state.turn!.playerId === "a" ? "b" : "a";
    const before = JSON.stringify(r.state);
    send(r, off, { type: "draw", seq: r.state.turn!.seq });
    expect(JSON.stringify(r.state)).toBe(before);
    expect(events(r).at(-1)).toMatchObject({ type: "rejected", playerId: off });
  });

  describe("turn clock", () => {
    it("fires hurry at the warning, then draws for an untouched draft, once", () => {
      const r = started({ turnSeconds: 30, rounds: 1 });
      const first = r.state.turn!.playerId;
      r.advance(30_000 - TIMER_WARNING_MS);
      expect(events(r).filter((e) => e.type === "hurry")).toEqual([{ type: "hurry", playerId: first }]);
      expect(r.state.turn!.playerId).toBe(first);
      r.advance(TIMER_WARNING_MS);
      expect(types(r)).toContain("drew");
      expect(r.state.turn!.playerId).not.toBe(first);
      expect(events(r).filter((e) => e.type === "hurry")).toHaveLength(1);
      // the new turn has a fresh clock
      expect(game.getHostView(r).turn?.remainingMs).toBe(30_000);
    });

    it("an invalid draft costs the penalty when the time is up", () => {
      const r = started({ turnSeconds: 30, rounds: 1 });
      const id = r.state.turn!.playerId;
      const tile = r.state.racks[id]![0]!;
      send(r, id, { type: "move", tileIds: [tile], to: { kind: "new" } });
      r.advance(30_000);
      expect(events(r).find((e) => e.type === "penalty")).toEqual({ type: "penalty", playerId: id, drawn: 3 });
      expect(r.state.racks[id]).toHaveLength(17);
    });

    it("a confirmed turn cancels its clock", () => {
      const r = started({ turnSeconds: 30, rounds: 1 });
      const id = r.state.turn!.playerId;
      const other = id === "a" ? "b" : "a";
      r.state.racks[id] = ["r10a", "r11a", "r12a", "b1a"];
      r.state.turn!.rack = ["r10a", "r11a", "r12a", "b1a"];
      send(r, id, { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
      const m = r.state.turn!.table[0]!.id;
      send(r, id, { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: m } });
      send(r, id, { type: "move", tileIds: ["r12a"], to: { kind: "meld", meldId: m } });
      send(r, id, { type: "confirm", seq: r.state.turn!.seq });
      expect(r.state.turn!.playerId).toBe(other);
      r.advance(29_000);
      expect(r.state.turn!.playerId).toBe(other);
      expect(types(r).filter((t) => t === "penalty")).toHaveLength(0);
    });

    it("no limit means no clock", () => {
      const r = started({ turnSeconds: null, rounds: 1 });
      const id = r.state.turn!.playerId;
      r.advance(3_600_000);
      expect(r.state.turn!.playerId).toBe(id);
      expect(game.getHostView(r).turn?.remainingMs).toBeNull();
    });
  });

  describe("round and match end", () => {
    function finishRound(r: R) {
      const id = r.state.turn!.playerId;
      const other = id === "a" ? "b" : "a";
      r.state.racks[id] = ["r10a", "r11a", "r12a"];
      r.state.turn!.rack = ["r10a", "r11a", "r12a"];
      r.state.racks[other] = ["k5a"];
      r.state.table = [];
      r.state.turn!.table = [];
      send(r, id, { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
      const m = r.state.turn!.table[0]!.id;
      send(r, id, { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: m } });
      send(r, id, { type: "move", tileIds: ["r12a"], to: { kind: "meld", meldId: m } });
      send(r, id, { type: "confirm", seq: r.state.turn!.seq });
      return { id, other };
    }

    it("next round by timer, with the time left in the views", () => {
      const r = started({ turnSeconds: 90, rounds: 2 });
      finishRound(r);
      expect(r.state.phase).toBe("round_end");
      expect(game.getHostView(r).nextInMs).toBe(ROUND_RESULT_MS);
      r.advance(5_000);
      expect(game.getHostView(r).nextInMs).toBe(ROUND_RESULT_MS - 5_000);
      r.advance(ROUND_RESULT_MS);
      expect(r.state.phase).toBe("playing");
      expect(r.state.round).toBe(2);
    });

    it("the TV or the VIP can skip the wait, and the timer does not fire twice", () => {
      const r = started({ turnSeconds: 90, rounds: 3 });
      finishRound(r);
      game.onHostInput!(r, { type: "next_round" });
      expect(r.state.round).toBe(2);
      r.advance(ROUND_RESULT_MS * 2);
      expect(r.state.round).toBe(2);
      finishRound(r);
      send(r, "b", { type: "next_round" });
      expect(r.state.phase).toBe("round_end");
      send(r, "a", { type: "next_round" });
      expect(r.state.round).toBe(3);
    });

    it("the TV can only send next_round, and only at the right time", () => {
      const r = started({ turnSeconds: 90, rounds: 2 });
      game.onHostInput!(r, { type: "next_round" });
      expect(r.state.round).toBe(1);
      game.onHostInput!(r, { type: "start" });
      game.onHostInput!(r, { type: "undo" });
      expect(r.state.phase).toBe("playing");
    });

    it("the last round goes to final, announces the scoreboard and closes with the totals shifted above 0", () => {
      const r = started({ turnSeconds: 90, rounds: 1 });
      const { id, other } = finishRound(r);
      expect(r.state.phase).toBe("final");
      expect(types(r)).toEqual(expect.arrayContaining(["round_end", "game_over"]));
      expect(r.announcedEndMs).toBe(FINAL_MS);
      expect(game.getHostView(r).winnerIds).toEqual([id]);
      expect(game.getHostView(r).nextInMs).toBe(FINAL_MS);
      r.advance(FINAL_MS);
      expect(r.endedWith).toEqual({ [id]: 11, [other]: 1 });
    });
  });

  describe("leaving", () => {
    it("a seat that leaves is removed; with one seat left the match ends", () => {
      const r = started({ turnSeconds: 90, rounds: 2 }, 3);
      const leaver = r.players.find((p) => p.id !== "a" && r.state.turn!.playerId !== p.id)!;
      r.setPlayers(r.players.filter((p) => p.id !== leaver.id));
      game.onPlayerLeave(r, leaver, "left");
      expect(r.state.removedIds).toEqual([leaver.id]);
      expect(r.state.phase).toBe("playing");
      const second = r.players.find((p) => p.id !== "a")!;
      r.setPlayers(r.players.filter((p) => p.id !== second.id));
      game.onPlayerLeave(r, second, "left");
      expect(r.state.phase).toBe("final");
      expect(r.state.roundResults.at(-1)?.reason).toBe("abandoned");
    });

    it("closes the game at once when only bots are left", () => {
      const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makeBot("x"), makeBot("y")], { seed: 2 });
      game.onStart(r);
      send(r, "a", { type: "start" });
      const leaver = r.getPlayer("a")!;
      r.setPlayers(r.players.filter((p) => p.id !== "a"));
      game.onPlayerLeave(r, leaver, "left");
      expect(r.endedWith).not.toBeNull();
    });
  });

  describe("absent player", () => {
    it("waits the grace, shows the countdown, then the bot brain plays for them", () => {
      const r = started({ turnSeconds: 120, rounds: 1 });
      const id = r.state.turn!.playerId;
      setDisconnected(r, id, false);
      expect(AUTOPILOT_AFTER_MS).toBe(ABSENT_GRACE_MS);
      expect(game.getHostView(r).absent).toMatchObject({ playerId: id, inMs: AUTOPILOT_AFTER_MS });
      r.advance(5_000);
      expect(game.getHostView(r).absent?.inMs).toBe(AUTOPILOT_AFTER_MS - 5_000);
      expect(r.state.autopilotIds).toEqual([]);
      r.advance(AUTOPILOT_AFTER_MS - 5_000);
      expect(r.state.autopilotIds).toEqual([id]);
      expect(game.getHostView(r).seats.find((s) => s.playerId === id)?.autopilot).toBe(true);
    });

    it("the autopilot only runs while they are gone, and coming back leaves a notice", () => {
      const r = started({ turnSeconds: 120, rounds: 1 });
      const id = r.state.turn!.playerId;
      setDisconnected(r, id, false);
      r.advance(AUTOPILOT_AFTER_MS);
      setDisconnected(r, id, true);
      expect(r.state.autopilotIds).toEqual([]);
      expect(game.getPlayerView(r, r.getPlayer(id)!).autopilotNotice).toBe(true);
      send(r, id, { type: "undo" });
      expect(r.state.autopilotNoticeIds).toEqual([]);
    });

    it("reconnecting within the grace cancels the autopilot", () => {
      const r = started({ turnSeconds: 120, rounds: 1 });
      const id = r.state.turn!.playerId;
      setDisconnected(r, id, false);
      r.advance(10_000);
      setDisconnected(r, id, true);
      r.advance(AUTOPILOT_AFTER_MS);
      expect(r.state.autopilotIds).toEqual([]);
      expect(game.getHostView(r).absent).toBeNull();
    });
  });

  it("views keep the racks secret from the TV and from other phones", () => {
    const r = started();
    r.state.table = [meld("m9", "y1a", "y2a", "y3a")];
    const host = JSON.stringify(game.getHostView(r));
    for (const id of r.state.racks["a"]!) expect(host).not.toContain(`"${id}"`);
    const b = game.getPlayerView(r, r.getPlayer("b")!);
    expect(b.rack).toEqual(r.state.racks["b"]!);
    expect(JSON.stringify(b.seats)).not.toMatch(/"rack"/);
  });
});
