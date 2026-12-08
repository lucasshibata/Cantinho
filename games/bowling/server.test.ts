import { describe, expect, it } from "vitest";
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import type { TestRoom } from "@party-games/game-sdk/testing";
import game from "./server";
import {
  FINAL_MS,
  READY_MS,
  RESULT_MS,
  SETTLE_MS,
  TURN_MS,
  totalScore,
  travelMsFor,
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

/** Past the countdown: it is the first player's turn to aim. */
function aiming(ids?: string[]): TestRoom<State> {
  const room = setup(ids);
  room.advance(READY_MS);
  return room;
}

function who(room: TestRoom<State>, id: string) {
  const player = room.getPlayer(id);
  if (!player) throw new Error(`no player ${id}`);
  return player;
}

/** A centered, strong throw (it is not a guaranteed strike, only likely to hit pins). */
function bowl(room: TestRoom<State>, id: string, power = 1, aim = 0.1, spin = 0): void {
  game.onInput(room, who(room, id), { type: "throw", aim, power, spin });
}

/** Lets the roll and result animations play, landing on the next turn. */
function finishTurn(room: TestRoom<State>, power = 1): void {
  room.advance(travelMsFor(power) + SETTLE_MS + RESULT_MS);
}

const turnOf = (room: TestRoom<State>): string | undefined =>
  room.state.players[room.state.turn]?.id;

describe("turn flow", () => {
  it("counts down, then the first player aims", () => {
    const room = setup();
    expect(room.state.phase).toBe("ready");
    room.advance(READY_MS);
    expect(room.state.phase).toBe("aiming");
    expect(turnOf(room)).toBe("a");
    expect(game.getPlayerView(room, who(room, "a")).isMyTurn).toBe(true);
    expect(game.getPlayerView(room, who(room, "b")).isMyTurn).toBe(false);
  });

  it("ignores throws and aim from a player who is not up", () => {
    const room = aiming();
    bowl(room, "b");
    expect(room.state.phase).toBe("aiming");
    game.onInput(room, who(room, "b"), { type: "aim", x: 0.5 });
    expect(room.state.aim).toBe(0);
    game.onInput(room, who(room, "a"), { type: "aim", x: 0.5 });
    expect(room.state.aim).toBe(0.5);
  });

  it("plays the roll, shows the result and passes the turn after every throw", () => {
    const room = aiming();
    bowl(room, "a");
    expect(room.state.phase).toBe("rolling");
    expect(room.events).toContainEqual({ type: "roll", playerId: "a" });
    room.advance(travelMsFor(1) + SETTLE_MS);
    expect(room.state.phase).toBe("result");
    expect(room.state.players[0]?.rolls).toHaveLength(1);
    room.advance(RESULT_MS);
    expect(room.state.phase).toBe("aiming");
    expect(turnOf(room)).toBe("b");
    expect(room.state.roll).toBeNull();
  });

  it("does not let a player throw twice in the same turn", () => {
    const room = aiming();
    bowl(room, "a");
    const seq = room.state.rollSeq;
    bowl(room, "a");
    expect(room.state.rollSeq).toBe(seq);
  });

  it("gives the second ball only the pins left standing", () => {
    const room = aiming();
    const first = room.state.players[0];
    if (!first) throw new Error("no player");
    // Player a already knocked down pins 1-6 with the first ball of the frame.
    first.rolls = [6];
    first.standing = first.standing.map((_, i) => i >= 6);
    const view = game.getPlayerView(room, who(room, "a"));
    expect(view.ball).toBe(2);
    expect(view.standingCount).toBe(4);

    bowl(room, "a");
    finishTurn(room);
    expect(first.rolls).toHaveLength(2);
    expect(first.rolls[1]).toBeLessThanOrEqual(4);
    // The frame is over, so the rack is set up again for the next one.
    expect(first.standing.every(Boolean)).toBe(true);
    expect(turnOf(room)).toBe("b");
  });

  it("throws automatically when the player takes too long", () => {
    const room = aiming();
    room.advance(TURN_MS);
    expect(room.state.phase).toBe("rolling");
    expect(room.state.roll?.playerId).toBe("a");
  });

  it("reports a gutter ball", () => {
    const room = aiming();
    bowl(room, "a", 1, 0.85, 1);
    room.advance(travelMsFor(1) + SETTLE_MS);
    expect(room.state.lastResult).toMatchObject({ playerId: "a", kind: "gutter", pins: 0 });
    expect(room.events).toContainEqual({ type: "result", playerId: "a", kind: "gutter", pins: 0 });
  });
});

describe("a whole game", () => {
  it("ends after everybody rolls their 10 frames and hands out the totals", () => {
    const room = aiming();
    let guard = 0;
    while (room.state.phase === "aiming" && guard++ < 100) {
      const id = turnOf(room) ?? "a";
      bowl(room, id);
      finishTurn(room);
    }
    expect(room.state.phase).toBe("final");
    expect(room.events.some((e) => (e as GameEvent).type === "game_over")).toBe(true);
    room.advance(FINAL_MS);
    const scores = room.endedWith;
    expect(scores).not.toBeNull();
    expect(scores?.a).toBe(totalScore(room.state.players[0]?.rolls ?? []));
    expect(scores?.b).toBe(totalScore(room.state.players[1]?.rolls ?? []));
    expect(room.state.winnerIds.length).toBeGreaterThan(0);
  });

  it("works with a single player", () => {
    const room = aiming(["solo"]);
    let guard = 0;
    while (room.state.phase === "aiming" && guard++ < 50) {
      bowl(room, "solo");
      finishTurn(room);
    }
    expect(room.state.phase).toBe("final");
    expect(room.state.winnerIds).toEqual(["solo"]);
  });
});

describe("players leaving", () => {
  it("moves on when the player whose turn it is leaves for good", () => {
    const room = aiming(["a", "b", "c"]);
    const leaving = who(room, "a");
    room.setPlayers(room.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(room, leaving, "left");
    expect(room.state.phase).toBe("aiming");
    expect(turnOf(room)).toBe("b");
  });

  it("keeps the order when someone else leaves", () => {
    const room = aiming(["a", "b", "c"]);
    const leaving = who(room, "c");
    room.setPlayers(room.players.filter((p) => p.id !== "c"));
    game.onPlayerLeave(room, leaving, "left");
    expect(turnOf(room)).toBe("a");
  });

  it("does not skip anyone when the roller leaves mid-animation", () => {
    const room = aiming(["a", "b", "c"]);
    bowl(room, "a");
    const leaving = who(room, "a");
    room.setPlayers(room.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(room, leaving, "left");
    room.advance(travelMsFor(1) + SETTLE_MS + RESULT_MS);
    expect(turnOf(room)).toBe("b");
  });

  it("keeps the game when a player only disconnects", () => {
    const room = aiming();
    game.onPlayerLeave(room, who(room, "a"), "disconnected");
    expect(room.state.players).toHaveLength(2);
    expect(room.state.phase).toBe("aiming");
  });
});

describe("views", () => {
  it("marks spectators and exposes scorecards to the host", () => {
    const room = aiming();
    expect(game.getPlayerView(room, makePlayer("watcher")).status).toBe("spectator");
    const host = game.getHostView(room);
    expect(host.players).toHaveLength(2);
    expect(host.players[0]?.marks).toHaveLength(10);
    expect(host.turnPlayerId).toBe("a");
    expect(host.standing).toHaveLength(10);
  });
});
