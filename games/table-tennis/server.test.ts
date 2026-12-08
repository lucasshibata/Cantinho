import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import {
  BASE_SPEED,
  FINAL_MS,
  HIT_ZONE,
  MISS_MARGIN,
  POINTS_TO_WIN,
  POINT_PAUSE_MS,
  POINT_SCORE,
  READY_MS,
  SERVE_TIMEOUT_MS,
  SWING_COOLDOWN_MS,
  WIN_BONUS,
  parseInput,
  serverFor,
} from "./rules";
import type { GameEvent, State } from "./types";

const TICK_MS = 1000 / 30;

function setup(): TestRoom<State> {
  const room = createTestRoom(game, [makePlayer("a"), makePlayer("b")]);
  game.onStart(room);
  return room;
}

/** Past the countdown: the ball waits for side 0 ("a") to serve. */
function serving(): TestRoom<State> {
  const room = setup();
  room.advance(READY_MS);
  return room;
}

function who(room: TestRoom<State>, id: string) {
  const player = room.getPlayer(id);
  if (!player) throw new Error(`no player ${id}`);
  return player;
}

function swing(room: TestRoom<State>, id: string, power = 0.6): void {
  const player = room.getPlayer(id);
  if (!player) throw new Error(`no player ${id}`);
  game.onInput(room, player, { type: "swing", power });
}

/** Runs ticks until `done` is true (or fails after `maxMs`). */
function tickUntil(room: TestRoom<State>, done: () => boolean, maxMs = 20_000): void {
  for (let t = 0; t < maxMs && !done(); t += TICK_MS) {
    game.tick?.(room, TICK_MS);
    room.advance(TICK_MS);
  }
  expect(done()).toBe(true);
}

/** Serves and lets the ball fly until it is inside the receiver's hit zone. */
function serveAndWaitInZone(room: TestRoom<State>, server = "a"): void {
  swing(room, server);
  tickUntil(room, () => game.getPlayerView(room, who(room, server === "a" ? "b" : "a")).inZone);
}

describe("parseInput", () => {
  it("accepts swings and clamps power to 0..1", () => {
    expect(parseInput({ type: "swing", power: 0.5 })).toEqual({ type: "swing", power: 0.5 });
    expect(parseInput({ type: "swing", power: 7 })).toEqual({ type: "swing", power: 1 });
    expect(parseInput({ type: "swing", power: -3 })).toEqual({ type: "swing", power: 0 });
    expect(parseInput({ type: "swing" })).toEqual({ type: "swing", power: 0.6 });
  });

  it("rejects everything else", () => {
    expect(parseInput({ type: "swing", power: "high" })).toBeNull();
    expect(parseInput({ type: "swing", power: NaN })).toBeNull();
    expect(parseInput({ type: "pump" })).toBeNull();
    expect(parseInput("swing")).toBeNull();
    expect(parseInput(null)).toBeNull();
  });
});

describe("serverFor", () => {
  it("changes server every two points", () => {
    expect([serverFor([0, 0]), serverFor([1, 0]), serverFor([1, 1]), serverFor([2, 1])]).toEqual([
      0, 0, 1, 1,
    ]);
    expect(serverFor([2, 2])).toBe(0);
  });
});

describe("match flow", () => {
  it("counts down, then waits for the server to serve", () => {
    const room = setup();
    expect(room.state.phase).toBe("ready");
    room.advance(READY_MS);
    expect(room.state.phase).toBe("serving");
    expect(game.getPlayerView(room, who(room, "a")).canServe).toBe(true);
    expect(game.getPlayerView(room, who(room, "b")).canServe).toBe(false);
  });

  it("ignores swings before the serve phase and from the receiver", () => {
    const room = setup();
    swing(room, "a");
    expect(room.state.phase).toBe("ready");
    room.advance(READY_MS);
    swing(room, "b");
    expect(room.state.phase).toBe("serving");
  });

  it("launches the ball on the serve swing", () => {
    const room = serving();
    swing(room, "a");
    expect(room.state.phase).toBe("rally");
    expect(room.state.ball.dir).toBe(1);
    expect(room.state.ball.speed).toBe(BASE_SPEED);
    expect(room.events).toContainEqual({ type: "serve", side: 0 });
  });

  it("serves automatically when the server takes too long", () => {
    const room = serving();
    room.advance(SERVE_TIMEOUT_MS);
    expect(room.state.phase).toBe("rally");
  });

  it("lets a receiver in the hit zone return the ball", () => {
    const room = serving();
    serveAndWaitInZone(room);
    expect(game.getPlayerView(room, who(room, "b")).incoming).toBe(true);
    swing(room, "b");
    expect(room.state.ball.dir).toBe(-1);
    expect(room.state.hits).toBe(1);
    expect(room.events.some((e) => (e as GameEvent).type === "hit")).toBe(true);
  });

  it("speeds the ball up along the rally", () => {
    const room = serving();
    serveAndWaitInZone(room);
    swing(room, "b");
    const first = room.state.ball.speed;
    tickUntil(room, () => game.getPlayerView(room, who(room, "a")).inZone);
    swing(room, "a");
    expect(room.state.ball.speed).toBeGreaterThan(first);
  });

  it("gives the point to the server when the receiver never swings", () => {
    const room = serving();
    swing(room, "a");
    tickUntil(room, () => room.state.phase === "point");
    expect(room.state.scores).toEqual([1, 0]);
    expect(room.state.lastPointBy).toBe(0);
    expect(room.state.ball.x).toBeGreaterThanOrEqual(1 + MISS_MARGIN);
    expect(room.events).toContainEqual({ type: "point", side: 0 });
  });

  it("serves again after the pause between points", () => {
    const room = serving();
    swing(room, "a");
    tickUntil(room, () => room.state.phase === "point");
    room.advance(POINT_PAUSE_MS);
    expect(room.state.phase).toBe("serving");
    expect(room.state.ball.dir).toBe(1);
  });

  it("wastes a swing made too early and applies a cooldown", () => {
    const room = serving();
    swing(room, "a");
    expect(room.state.ball.x).toBeLessThan(1 - HIT_ZONE);
    swing(room, "b"); // too early: whiff
    expect(room.state.ball.dir).toBe(1);
    room.advance(50);
    tickUntil(room, () => game.getPlayerView(room, who(room, "b")).inZone);
    // Still inside the cooldown of the whiff: the swing is ignored.
    room.state.lastSwingAt[1] = room.now();
    swing(room, "b");
    expect(room.state.ball.dir).toBe(1);
    room.advance(SWING_COOLDOWN_MS);
    swing(room, "b");
    expect(room.state.ball.dir).toBe(-1);
  });

  it("does not let the player who just hit swing again at their own ball", () => {
    const room = serving();
    serveAndWaitInZone(room);
    swing(room, "b");
    room.advance(SWING_COOLDOWN_MS);
    swing(room, "b");
    expect(room.state.hits).toBe(1);
  });

  it("ends the match at the target score and hands out points", () => {
    const room = serving();
    room.state.scores = [POINTS_TO_WIN - 1, 2];
    swing(room, "a");
    tickUntil(room, () => room.state.phase === "final");
    expect(room.state.winnerSide).toBe(0);
    expect(room.events).toContainEqual({ type: "game_over", winnerSide: 0 });
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({
      a: POINTS_TO_WIN * POINT_SCORE + WIN_BONUS,
      b: 2 * POINT_SCORE,
    });
  });

  it("gives the walkover to the opponent when a player leaves for good", () => {
    const room = serving();
    const leaving = who(room, "a");
    room.setPlayers([who(room, "b")]);
    game.onPlayerLeave(room, leaving, "left");
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerSide).toBe(1);
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ b: WIN_BONUS });
  });

  it("keeps the match when a player only disconnects", () => {
    const room = serving();
    game.onPlayerLeave(room, who(room, "a"), "disconnected");
    expect(room.state.phase).toBe("serving");
  });
});

describe("views", () => {
  it("hides nothing secret but marks spectators", () => {
    const room = serving();
    const spectator = makePlayer("watcher");
    expect(game.getPlayerView(room, spectator).status).toBe("spectator");
    expect(game.getPlayerView(room, who(room, "a")).side).toBe(0);
    expect(game.getPlayerView(room, who(room, "b")).side).toBe(1);
  });

  it("raises the ball in mid-flight for the host", () => {
    const room = serving();
    swing(room, "a");
    tickUntil(room, () => room.state.ball.x > 0.45);
    expect(game.getHostView(room).ball.lift).toBeGreaterThan(0.9);
  });
});
