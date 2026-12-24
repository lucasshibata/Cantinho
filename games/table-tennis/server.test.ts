import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FINAL_MS, POINT_SCORE, READY_MS, RESUME_MS, SERVE_TIMEOUT_MS, WIN_BONUS } from "./rules";
import { SYNC_EVERY_TICKS, TICK_RATE } from "./config";
import { quatFromAxisAngle } from "./math";
import game from "./server";
import type { GameEvent, Input, State } from "./types";

const TICK_MS = 1000 / TICK_RATE;

function setup(players = [makePlayer("a"), makePlayer("b")]): TestRoom<State> {
  const room = createTestRoom(game, players);
  game.onStart(room);
  return room;
}

function send(room: TestRoom<State>, id: string, input: Input): void {
  const player = room.getPlayer(id);
  if (!player) throw new Error(`no player ${id}`);
  game.onInput(room, player, input);
}

/** Runs `ms` of game time in server ticks. */
function play(room: TestRoom<State>, ms: number): void {
  for (let t = 0; t < ms; t += TICK_MS) {
    room.advance(TICK_MS);
    game.tick?.(room, TICK_MS);
  }
}

const events = (room: TestRoom<State>): GameEvent[] => room.events as GameEvent[];
const types = (room: TestRoom<State>): string[] => events(room).map((e) => e.type);

function serving(): TestRoom<State> {
  const room = setup();
  room.advance(READY_MS);
  return room;
}

describe("table-tennis server", () => {
  it("declares a 2 player motion game with quiet pose inputs", () => {
    expect(game.id).toBe("table-tennis");
    expect(game.minPlayers).toBe(2);
    expect(game.maxPlayers).toBe(2);
    expect(game.category).toBe("motion");
    expect(game.tickRate).toBe(TICK_RATE);
    expect(game.isQuietInput?.({ type: "pose", q: [0, 0, 0, 1], a: null, t: 1 })).toBe(true);
    expect(game.isQuietInput?.({ type: "recalibrate" })).toBe(true);
    expect(game.isQuietInput?.({ type: "serve" })).toBe(false);
  });

  it("starts in ready and moves to serving by itself", () => {
    const room = setup();
    expect(room.state.phase).toBe("ready");
    expect(game.getHostView(room).remainingMs).toBe(READY_MS);
    room.advance(READY_MS);
    expect(room.state.phase).toBe("serving");
    const view = game.getPlayerView(room, makePlayer("a"));
    expect(view.canServe).toBe(true);
    expect(game.getPlayerView(room, makePlayer("b")).canServe).toBe(false);
    expect(game.getHostView(room).ball).toBeNull();
  });

  it("only the server's tap tosses the ball (and only once)", () => {
    const room = serving();
    send(room, "b", { type: "serve" });
    expect(room.state.phase).toBe("serving");
    send(room, "a", { type: "serve" });
    expect(room.state.phase).toBe("toss");
    expect(events(room)).toContainEqual({ type: "toss", side: 0 });
    expect(game.getHostView(room).ball).not.toBeNull();
    const count = types(room).filter((t) => t === "toss").length;
    send(room, "a", { type: "serve" });
    expect(types(room).filter((t) => t === "toss").length).toBe(count);
  });

  it("tosses automatically when the server never taps", () => {
    const room = serving();
    room.advance(SERVE_TIMEOUT_MS);
    expect(room.state.phase).toBe("toss");
  });

  it("an untouched toss is a point for the receiver, then the next serve comes", () => {
    const room = serving();
    send(room, "a", { type: "serve" });
    play(room, 3000);
    expect(room.state.scores).toEqual([0, 1]);
    expect(room.state.lastPointReason).toBe("toss_missed");
    expect(events(room)).toContainEqual({ type: "point", side: 1, reason: "toss_missed" });
    room.advance(5000);
    expect(room.state.phase).toBe("serving");
    expect(room.state.serverSide).toBe(0);
  });

  it("pose inputs store the target, drop stale packets and never sync by themselves", () => {
    const room = serving();
    const before = room.syncCount;
    const q = quatFromAxisAngle([0, 1, 0], -0.3);
    send(room, "a", { type: "pose", q, a: [0, 0, -10], t: 100 });
    send(room, "a", { type: "pose", q: [0, 0, 0, 1], a: null, t: 90 });
    expect(room.syncCount).toBe(before);
    expect(room.state.paddles[0].targetQuat).toEqual(q);
    expect(room.state.paddles[0].lastInputT).toBe(100);
    // A reloaded phone restarts its clock: a much older timestamp is accepted.
    send(room, "a", { type: "pose", q: [0, 0, 0, 1], a: null, t: 5 });
    // (100 - 5 < gap) is still stale; a gap above 5 s is a clock reset.
    expect(room.state.paddles[0].lastInputT).toBe(100);
    send(room, "a", { type: "pose", q: [0, 0, 0, 1], a: null, t: 200 });
    expect(room.state.paddles[0].lastInputT).toBe(200);
    send(room, "a", { type: "pose", q: [0, 0, 0, 1], a: null, t: 1 });
    expect(room.state.paddles[0].lastInputT).toBe(200);
    room.state.paddles[0].lastInputT = 600_000;
    send(room, "a", { type: "pose", q: [0, 0, 0, 1], a: null, t: 10 });
    expect(room.state.paddles[0].lastInputT).toBe(10);
  });

  it("the paddle follows the phone and the host sees it", () => {
    const room = serving();
    send(room, "a", { type: "pose", q: quatFromAxisAngle([0, 0, 1], -0.4), a: null, t: 1 });
    play(room, 200);
    const view = game.getHostView(room);
    expect(view.sides[0].paddle.pos[2]).toBeGreaterThan(0.3);
    expect(view.simTime).toBeGreaterThan(0);
  });

  it("recalibrate puts the paddle back to neutral", () => {
    const room = serving();
    send(room, "a", { type: "pose", q: quatFromAxisAngle([0, 0, 1], -0.4), a: null, t: 1 });
    play(room, 200);
    send(room, "a", { type: "recalibrate" });
    expect(room.state.paddles[0].pose.pos[2]).toBe(0);
    expect(room.state.paddles[0].lastInputT).toBeNull();
  });

  it("syncs only every few ticks (and on phase changes)", () => {
    const room = serving();
    const before = room.syncCount;
    play(room, TICK_MS * SYNC_EVERY_TICKS * 10);
    const syncs = room.syncCount - before;
    expect(syncs).toBeGreaterThanOrEqual(9);
    expect(syncs).toBeLessThanOrEqual(11);
  });

  it("pauses when a human disconnects and resumes with a countdown", () => {
    const room = serving();
    send(room, "a", { type: "serve" });
    play(room, 100);
    const ball = [...room.state.ball.pos];
    room.setPlayers([makePlayer("a", { connected: false }), makePlayer("b")]);
    game.onPlayerLeave(room, makePlayer("a", { connected: false }), "disconnected");
    expect(room.state.phase).toBe("paused");
    expect(events(room)).toContainEqual({ type: "paused" });
    expect(game.getPlayerView(room, makePlayer("b")).paused).toBe(true);
    expect(game.getHostView(room).sides[0].away).toBe(true);
    // Frozen: no time passes and the ball does not move.
    play(room, 5000);
    expect(room.state.ball.pos).toEqual(ball);
    expect(room.state.phase).toBe("paused");

    room.setPlayers([makePlayer("a"), makePlayer("b")]);
    game.onPlayerJoin(room, makePlayer("a"));
    expect(room.state.phase).toBe("paused");
    expect(game.getHostView(room).remainingMs).toBeCloseTo(RESUME_MS, 3);
    room.advance(RESUME_MS);
    expect(room.state.phase).toBe("toss");
    expect(events(room)).toContainEqual({ type: "resumed" });
  });

  it("does not resume while the other human is still away", () => {
    const room = serving();
    room.setPlayers([makePlayer("a", { connected: false }), makePlayer("b", { connected: false })]);
    game.onPlayerLeave(room, makePlayer("a", { connected: false }), "disconnected");
    game.onPlayerLeave(room, makePlayer("b", { connected: false }), "disconnected");
    room.setPlayers([makePlayer("a"), makePlayer("b", { connected: false })]);
    game.onPlayerJoin(room, makePlayer("a"));
    expect(game.getHostView(room).remainingMs).toBeNull();
    room.advance(RESUME_MS * 2);
    expect(room.state.phase).toBe("paused");
  });

  it("never pauses for a bot", () => {
    const room = setup([makePlayer("a"), makeBot("b")]);
    room.advance(READY_MS);
    game.onPlayerLeave(room, makeBot("b", { connected: false }), "disconnected");
    expect(room.state.phase).toBe("serving");
  });

  it("a player who leaves for good loses by walkover", () => {
    const room = serving();
    room.setPlayers([makePlayer("b")]);
    game.onPlayerLeave(room, makePlayer("a"), "left");
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerSide).toBe(1);
    expect(room.state.lastPointReason).toBe("walkover");
    expect(events(room)).toContainEqual({ type: "game_over", winnerSide: 1 });
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ b: 1 + WIN_BONUS });
  });

  it("a finished match goes to the scoreboard after FINAL_MS", () => {
    const room = serving();
    room.state.scores = [0, 10];
    send(room, "a", { type: "serve" });
    play(room, 3000);
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerSide).toBe(1);
    expect(events(room)).toContainEqual({ type: "game_over", winnerSide: 1 });
    expect(room.endedWith).toBeNull();
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 1, b: 1 + 11 * POINT_SCORE + WIN_BONUS });
  });

  it("player views report status and winner", () => {
    const room = serving();
    room.state.scores = [0, 10];
    send(room, "a", { type: "serve" });
    play(room, 3000);
    expect(game.getPlayerView(room, makePlayer("a")).status).toBe("lost");
    expect(game.getPlayerView(room, makePlayer("b")).status).toBe("won");
    expect(game.getPlayerView(room, makePlayer("b")).winnerId).toBe("b");
    expect(game.getPlayerView(room, makePlayer("zz")).status).toBe("spectator");
  });
});
