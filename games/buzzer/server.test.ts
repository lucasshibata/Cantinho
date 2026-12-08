import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import { parseInput, pointsForPosition, rankTotals, getReadyDelay } from "./rules";
import type { State } from "./types";

const ids = ["a", "b", "c", "d"];

function setup(count = 3, seed = 1): TestRoom<State> {
  const room = createTestRoom(
    game,
    ids.slice(0, count).map((id) => makePlayer(id)),
    { seed },
  );
  game.onStart(room);
  return room;
}

function player(room: TestRoom<State>, index: number) {
  const p = room.players[index];
  if (!p) throw new Error("no player");
  return p;
}

const press = (room: TestRoom<State>, id: string) => {
  const p = room.getPlayer(id);
  if (p) game.onInput(room, p, { type: "press" });
};

function toGo(room: TestRoom<State>): void {
  for (let i = 0; i < 5000 && room.state.phase === "get_ready"; i++) room.advance(1);
  expect(room.state.phase).toBe("go");
}

/** Plays a whole round where `order` press (spaced 100 ms) and returns after results. */
function playRound(room: TestRoom<State>, order: string[]): void {
  toGo(room);
  for (const id of order) {
    room.advance(100);
    press(room, id);
  }
  room.advance(4000 - order.length * 100); // GO timeout (c never presses)
  room.advance(3500); // results
}

describe("parseInput", () => {
  it("accepts press and rejects everything else", () => {
    expect(parseInput({ type: "press" })).toEqual({ type: "press" });
    expect(parseInput({ type: "press", extra: 1 })).toEqual({ type: "press" });
    for (const bad of [null, undefined, 3, "press", [], {}, { type: "other" }, { type: 1 }]) {
      expect(parseInput(bad)).toBeNull();
    }
  });
});

describe("rules helpers", () => {
  it("points by position", () => {
    expect([0, 1, 2, 3, 9].map(pointsForPosition)).toEqual([100, 60, 30, 10, 10]);
  });
  it("ranks with ties", () => {
    const r = rankTotals({ a: 10, b: 30, c: 10 }, ["a", "b", "c"]);
    expect(r.map((x) => [x.playerId, x.rank])).toEqual([
      ["b", 1],
      ["a", 2],
      ["c", 2],
    ]);
  });
  it("get-ready delay stays in 2-5 s", () => {
    expect(getReadyDelay(() => 0)).toBe(2000);
    expect(getReadyDelay(() => 0.999999)).toBeLessThan(5000);
  });
});

describe("buzzer game", () => {
  it("has the expected metadata", () => {
    expect(game.id).toBe("buzzer");
    expect([game.minPlayers, game.maxPlayers]).toEqual([2, 12]);
  });

  it("runs get_ready, then go after 2-5 s, emitting go", () => {
    const room = setup();
    expect(room.state.phase).toBe("get_ready");
    expect(room.state.round).toBe(1);
    room.advance(1999);
    expect(room.state.phase).toBe("get_ready");
    room.advance(3001);
    expect(room.state.phase).toBe("go");
    expect(room.events).toContainEqual({ type: "go" });
  });

  it("is deterministic with the same seed", () => {
    const goTimes = [1, 1, 7].map((seed) => {
      const room = setup(2, seed);
      toGo(room);
      return room.state.goAt;
    });
    expect(goTimes[0]).toBe(goTimes[1]);
    expect(goTimes[0]).not.toBe(goTimes[2]);
  });

  it("locks out a false start without scoring", () => {
    const room = setup();
    press(room, "a");
    expect(room.state.lockedOut).toEqual(["a"]);
    expect(room.events).toContainEqual({ type: "false_start", playerId: "a" });
    toGo(room);
    press(room, "a"); // locked: ignored
    press(room, "b");
    expect(room.state.presses.map((p) => p.playerId)).toEqual(["b"]);
    room.advance(4000);
    expect(room.state.totals).toEqual({ a: 0, b: 100, c: 0 });
    const view = game.getPlayerView(room, player(room, 0));
    expect(view.status).toBe("locked");
  });

  it("orders presses and awards points with measured reaction time", () => {
    const room = setup(4);
    toGo(room);
    for (const id of ["c", "a", "d", "b"]) {
      room.advance(150);
      press(room, id);
    }
    expect(room.state.phase).toBe("round_result"); // everyone pressed: ended early
    expect(room.state.presses.map((p) => [p.playerId, p.reactionMs])).toEqual([
      ["c", 150],
      ["a", 300],
      ["d", 450],
      ["b", 600],
    ]);
    expect(room.state.totals).toEqual({ a: 60, b: 10, c: 100, d: 30 });
    expect(room.events).toContainEqual({ type: "first_press", playerId: "c" });
    expect(room.events).toContainEqual({ type: "round_end" });
    const host = game.getHostView(room);
    expect(host.presses.map((p) => p.points)).toEqual([100, 60, 30, 10]);
  });

  it("ignores a double press", () => {
    const room = setup(3);
    toGo(room);
    press(room, "a");
    press(room, "a");
    expect(room.state.presses).toHaveLength(1);
    expect(room.events.filter((e) => (e as { type: string }).type === "first_press")).toHaveLength(
      1,
    );
  });

  it("waits until 4 s after GO when someone has not pressed", () => {
    const room = setup(3);
    toGo(room);
    press(room, "a");
    room.advance(3999);
    expect(room.state.phase).toBe("go");
    room.advance(1);
    expect(room.state.phase).toBe("round_result");
    expect(room.state.totals.a).toBe(100);
  });

  it("shows nobody pressed when the round times out empty", () => {
    const room = setup();
    toGo(room);
    room.advance(4000);
    const host = game.getHostView(room);
    expect(host.phase).toBe("round_result");
    expect(host.nobodyPressed).toBe(true);
    expect(room.state.totals).toEqual({ a: 0, b: 0, c: 0 });
  });

  it("advances to the next round after 3.5 s of results", () => {
    const room = setup();
    toGo(room);
    room.advance(4000);
    room.advance(3499);
    expect(room.state.phase).toBe("round_result");
    room.advance(1);
    expect(room.state.phase).toBe("get_ready");
    expect(room.state.round).toBe(2);
    expect(room.state.presses).toEqual([]);
  });

  it("does not wait for disconnected players", () => {
    const room = setup(3);
    room.setPlayers([makePlayer("a"), makePlayer("b"), makePlayer("c", { connected: false })]);
    toGo(room);
    press(room, "a");
    press(room, "b");
    expect(room.state.phase).toBe("round_result");
  });

  it("ends the round when the last awaited player disconnects", () => {
    const room = setup(3);
    toGo(room);
    press(room, "a");
    press(room, "b");
    expect(room.state.phase).toBe("go");
    const c = makePlayer("c", { connected: false });
    room.setPlayers([makePlayer("a"), makePlayer("b"), c]);
    game.onPlayerLeave(room, c, "disconnected");
    expect(room.state.phase).toBe("round_result");
  });

  it("drops a player who leaves mid-round", () => {
    const room = setup(3);
    toGo(room);
    press(room, "a");
    press(room, "b");
    room.setPlayers([makePlayer("b"), makePlayer("c")]);
    game.onPlayerLeave(room, makePlayer("a"), "left");
    expect(room.state.presses.map((p) => p.playerId)).toEqual(["b"]);
    expect(room.state.totals).toEqual({ b: 0, c: 0 });
    press(room, "c");
    expect(room.state.totals).toEqual({ b: 100, c: 60 });
  });

  it("ends early when nobody is left", () => {
    const room = setup(2);
    toGo(room);
    room.setPlayers([]);
    game.onPlayerLeave(room, makePlayer("a"), "left");
    expect(room.endedWith).toEqual({});
  });

  it("plays 5 rounds, shows the final screen and calls endGame with every participant", () => {
    const room = setup(3);
    for (let r = 1; r <= 5; r++) {
      expect(room.state.round).toBe(r);
      playRound(room, ["a", "b"]); // c never presses
    }
    expect(room.state.phase).toBe("final");
    expect(room.endedWith).toBeNull();
    expect(game.getHostView(room).ranking.map((x) => x.playerId)).toEqual(["a", "b", "c"]);
    room.advance(3999);
    expect(room.endedWith).toBeNull();
    room.advance(1);
    expect(room.endedWith).toEqual({ a: 500, b: 300, c: 0 });
  });

  it("player view is specific to the player and spectators are marked", () => {
    const room = setup(2);
    toGo(room);
    room.advance(120);
    press(room, "b");
    const a = game.getPlayerView(room, player(room, 0));
    const b = game.getPlayerView(room, player(room, 1));
    expect(a.status).toBe("go");
    expect(b).toMatchObject({ status: "pressed", position: 1, reactionMs: 120 });
    expect(game.getPlayerView(room, makePlayer("z")).status).toBe("spectator");
  });
});
