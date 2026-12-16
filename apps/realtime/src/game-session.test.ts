import type { AnyGame, Cancel, GamePlayer, GameScores } from "@party-games/game-sdk";
import { makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { fakeGame, tickGame } from "./fake-game";
import { GameSession, type SessionHost } from "./game-session";
import type { Timers } from "./timers";

/** Manual clock: callbacks run only when `advance` is called. */
function createManualTimers() {
  let time = 0;
  let nextId = 1;
  const tasks = new Map<number, { at: number; every: number | null; callback: () => void }>();
  const timers: Timers = {
    now: () => time,
    setTimeout(callback, ms): Cancel {
      const id = nextId++;
      tasks.set(id, { at: time + ms, every: null, callback });
      return () => void tasks.delete(id);
    },
    setInterval(callback, ms): Cancel {
      const id = nextId++;
      tasks.set(id, { at: time + ms, every: ms, callback });
      return () => void tasks.delete(id);
    },
  };
  const advance = (ms: number): void => {
    const target = time + ms;
    for (;;) {
      const next = [...tasks.entries()]
        .filter(([, t]) => t.at <= target)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, task] = next;
      time = task.at;
      if (task.every === null) tasks.delete(id);
      else task.at += task.every;
      task.callback();
    }
    time = target;
  };
  return { timers, advance, pending: () => tasks.size };
}

function setup(game: AnyGame = fakeGame) {
  const roster: GamePlayer[] = [makePlayer("a"), makePlayer("b")];
  const clock = createManualTimers();
  const calls = {
    syncs: 0,
    events: [] as unknown[],
    finished: null as GameScores | null,
    faults: 0,
    announced: null as number | null,
  };
  const host: SessionHost = {
    getPlayer: (id) => roster.find((p) => p.id === id),
    requestSync: () => void calls.syncs++,
    emit: (event) => void calls.events.push(event),
    announceEnd: (ms) => void (calls.announced = ms),
    finish: (scores) => void (calls.finished = scores),
    fault: () => void calls.faults++,
  };
  const session = new GameSession(game, roster, host, clock.timers, () => 0.5);
  return { session, roster, clock, calls };
}

describe("GameSession", () => {
  it("syncs after start and after inputs, and rejects unparsable input", () => {
    const { session, calls } = setup();
    session.start();
    const afterStart = calls.syncs;
    expect(afterStart).toBeGreaterThan(0);
    expect(session.handleInput("a", { type: "press" })).toBe(true);
    expect(calls.syncs).toBeGreaterThan(afterStart);
    expect(session.handleInput("a", { type: "nope" })).toBe(false);
    expect(session.handleInput("ghost", { type: "press" })).toBe(false);
  });

  it("does not sync after quiet inputs", () => {
    const { session, calls } = setup();
    session.start();
    const before = calls.syncs;
    expect(session.handleInput("a", { type: "quiet" })).toBe(true);
    expect(calls.syncs).toBe(before);
    session.handleInput("a", { type: "press" });
    expect(calls.syncs).toBeGreaterThan(before);
  });

  it("runs scheduled callbacks, emits events and syncs afterwards", () => {
    const { session, clock, calls } = setup();
    session.start();
    session.handleInput("a", { type: "later" });
    const before = calls.syncs;
    clock.advance(25);
    expect(calls.events).toEqual([{ kind: "later" }]);
    expect(calls.syncs).toBeGreaterThan(before);
  });

  it("cancels timers when stopped and ignores late endGame", () => {
    const { session, clock, calls } = setup();
    session.start();
    session.handleInput("a", { type: "later" });
    session.stop();
    expect(clock.pending()).toBe(0);
    clock.advance(100);
    expect(calls.events).toEqual([]);
    session.endGame({ a: 1 });
    expect(calls.finished).toBeNull();
  });

  it("reports exceptions from game code as faults", () => {
    const { session, calls } = setup();
    session.start();
    session.handleInput("a", { type: "boom" });
    expect(calls.faults).toBe(1);
  });

  it("forwards endGame once", () => {
    const { session, calls } = setup();
    session.start();
    session.handleInput("a", { type: "press" });
    session.handleInput("a", { type: "finish" });
    expect(calls.finished).toEqual({ a: 1, b: 0 });
  });

  it("drops participants who left for good from room.players", () => {
    const { session, roster } = setup();
    session.start();
    roster.splice(0, 1);
    expect(session.players.map((p) => p.id)).toEqual(["b"]);
    expect(session.getPlayer("a")).toBeUndefined();
  });

  it("runs tick at tickRate and stops the interval when stopped", () => {
    const { session, clock, calls } = setup(tickGame);
    session.start();
    clock.advance(25); // 50 Hz -> one tick every 20 ms
    expect(clock.pending()).toBe(1);
    clock.advance(40);
    expect(calls.finished).toEqual({});
    session.stop();
    expect(clock.pending()).toBe(0);
  });
});
