import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import {
  FINAL_MS,
  FIRST_BALLOON_PUMPS,
  MAX_BALLOON_PUMPS,
  MIN_PUMP_INTERVAL_MS,
  POINTS_PER_BALLOON,
  READY_MS,
  ROUND_MS,
  WIN_BONUS,
  parseInput,
  pumpsNeeded,
} from "./rules";
import type { GameEvent, State } from "./types";

function setup(ids = ["a", "b"]): TestRoom<State> {
  const room = createTestRoom(
    game,
    ids.map((id) => makePlayer(id)),
  );
  game.onStart(room);
  return room;
}

function start(ids?: string[]): TestRoom<State> {
  const room = setup(ids);
  room.advance(READY_MS);
  return room;
}

/** One stroke from `id`, spaced so it is never "too fast". */
function pump(room: TestRoom<State>, id: string): void {
  const player = room.getPlayer(id);
  if (!player) throw new Error(`no player ${id}`);
  game.onInput(room, player, { type: "pump" });
  room.advance(MIN_PUMP_INTERVAL_MS);
}

function popBalloons(room: TestRoom<State>, id: string, count: number): void {
  for (let i = 0; i < count; i++) {
    const needed = room.state.progress[id]?.needed ?? 0;
    for (let s = 0; s < needed; s++) pump(room, id);
  }
}

describe("parseInput", () => {
  it("accepts only pump strokes", () => {
    expect(parseInput({ type: "pump" })).toEqual({ type: "pump" });
    expect(parseInput({ type: "pump", extra: 99 })).toEqual({ type: "pump" });
    expect(parseInput({ type: "pop" })).toBeNull();
    expect(parseInput("pump")).toBeNull();
    expect(parseInput(null)).toBeNull();
  });
});

describe("pumpsNeeded", () => {
  it("grows with each balloon up to the max", () => {
    expect(pumpsNeeded(0)).toBe(FIRST_BALLOON_PUMPS);
    expect(pumpsNeeded(1)).toBeGreaterThan(pumpsNeeded(0));
    expect(pumpsNeeded(100)).toBe(MAX_BALLOON_PUMPS);
  });
});

describe("balloon pump", () => {
  it("is a motion game playable alone", () => {
    expect(game.minPlayers).toBe(1);
    expect(game.category).toBe("motion");
  });

  it("ignores strokes during the countdown", () => {
    const room = setup();
    pump(room, "a");
    expect(room.state.phase).toBe("ready");
    expect(room.state.progress.a?.totalPumps).toBe(0);
  });

  it("starts the round after the countdown", () => {
    const room = start();
    expect(room.state.phase).toBe("playing");
    expect(game.getHostView(room).remainingMs).toBe(ROUND_MS);
  });

  it("fills the balloon one stroke at a time", () => {
    const room = start();
    pump(room, "a");
    pump(room, "a");
    expect(room.state.progress.a).toMatchObject({ pumps: 2, totalPumps: 2, popped: 0 });
    expect(game.getPlayerView(room, makePlayer("a"))).toMatchObject({
      pumps: 2,
      status: "playing",
    });
  });

  it("ignores strokes faster than a human can pump", () => {
    const room = start();
    const a = room.getPlayer("a");
    if (!a) throw new Error("no player");
    game.onInput(room, a, { type: "pump" });
    room.advance(MIN_PUMP_INTERVAL_MS - 1);
    game.onInput(room, a, { type: "pump" });
    expect(room.state.progress.a?.pumps).toBe(1);
  });

  it("pops the balloon and starts a bigger one", () => {
    const room = start();
    popBalloons(room, "a", 1);
    expect(room.state.progress.a).toMatchObject({ popped: 1, pumps: 0, needed: pumpsNeeded(1) });
    expect(room.events).toContainEqual({
      type: "pop",
      playerId: "a",
      popped: 1,
    } satisfies GameEvent);
  });

  it("ends the round on time and scores balloons plus the winner bonus", () => {
    const room = start(["a", "b", "c"]);
    popBalloons(room, "a", 2);
    popBalloons(room, "b", 1);
    room.advance(ROUND_MS);
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerIds).toEqual(["a"]);
    expect(game.getPlayerView(room, makePlayer("a")).status).toBe("won");
    expect(game.getPlayerView(room, makePlayer("b"))).toMatchObject({ status: "lost", rank: 2 });
    pump(room, "b");
    expect(room.state.progress.b?.popped).toBe(1);

    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({
      a: 2 * POINTS_PER_BALLOON + WIN_BONUS,
      b: POINTS_PER_BALLOON,
      c: 0,
    });
  });

  it("shares the win on a tie and gives no bonus when nobody popped", () => {
    const tie = start();
    popBalloons(tie, "a", 1);
    popBalloons(tie, "b", 1);
    tie.advance(ROUND_MS);
    expect(tie.state.winnerIds).toEqual(["a", "b"]);

    const empty = start();
    empty.advance(ROUND_MS + FINAL_MS);
    expect(empty.state.winnerIds).toEqual([]);
    expect(empty.endedWith).toEqual({ a: 0, b: 0 });
  });

  it("works with a single player", () => {
    const room = start(["solo"]);
    popBalloons(room, "solo", 1);
    room.advance(ROUND_MS);
    expect(room.state.winnerIds).toEqual(["solo"]);
    expect(game.getPlayerView(room, makePlayer("solo")).bestOpponent).toBeNull();
  });

  it("treats latecomers as spectators", () => {
    const room = start();
    const view = game.getPlayerView(room, makePlayer("late"));
    expect(view.status).toBe("spectator");
    const late = makePlayer("late");
    game.onInput(room, late, { type: "pump" });
    expect(room.state.progress.late).toBeUndefined();
  });

  it("keeps a disconnected player and ends when everyone left", () => {
    const room = start(["a"]);
    const a = room.getPlayer("a");
    if (!a) throw new Error("no player");
    game.onPlayerLeave(room, { ...a, connected: false }, "disconnected");
    expect(room.state.playerIds).toEqual(["a"]);
    room.setPlayers([]);
    game.onPlayerLeave(room, a, "left");
    expect(room.endedWith).toEqual({});
  });
});
