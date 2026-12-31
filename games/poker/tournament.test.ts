import { describe, expect, it } from "vitest";
import { blindsAt, DEFAULT_CONFIG } from "./constants";
import { roomScores } from "./scoring";
import { Table } from "./test-helpers";
import { buildHostView, buildPlayerView } from "./views";

function allIn(stacks: Record<string, number>): Table {
  const t = new Table(["a", "b", "c"], { mode: "tournament" });
  for (const [id, stack] of Object.entries(stacks)) t.setStack(id, stack);
  t.start();
  t.rig({ a: "Qs Qh", b: "Ks Kh", c: "As Ah" }, "2c 7d 9h 3s 4c");
  t.act({ type: "all_in" });
  t.act({ type: "all_in" });
  t.act({ type: "call" });
  t.toResult();
  return t;
}

describe("levels", () => {
  it("raises the blinds with the time played, at the next hand", () => {
    const t = new Table(["a", "b", "c"], { mode: "tournament", levelMinutes: 3 });
    t.start();
    // The 1.8 s of the deal have already gone by.
    t.now += 60_000;
    t.ok("a", { type: "pause" });
    t.now += 600_000;
    t.ok("a", { type: "resume" });
    expect(buildHostView(t.state, t.now).level).toMatchObject({ number: 1, remainingMs: 118_200 });
    t.now += 130_000;
    expect(buildHostView(t.state, t.now)).toMatchObject({ level: { number: 1, remainingMs: 0 } });
    expect(buildHostView(t.state, t.now).blinds.big).toBe(10);
    t.foldOut();
    t.nextHand();
    expect(t.eventsOf("level_up")).toEqual([
      { type: "level_up", level: 2, blinds: { small: 10, big: 20, ante: 0 } },
    ]);
    expect(t.state.currentBet).toBe(20);
  });

  it("doubles after the last level of the table, and never in cash", () => {
    const config = { ...DEFAULT_CONFIG, mode: "tournament" as const };
    expect(blindsAt(config, 16).small).toBe(1000);
    expect(blindsAt(config, 18).small).toBe(4000);
    expect(blindsAt(DEFAULT_CONFIG, 9)).toEqual({ small: 5, big: 10, ante: 0 });
  });
});

describe("eliminations", () => {
  it("places who began the hand with more chips better, and ends with one left", () => {
    const t = allIn({ a: 100, b: 200 });
    expect(t.state.result?.eliminated).toEqual([
      { playerId: "a", place: 3 },
      { playerId: "b", place: 2 },
    ]);
    expect(buildPlayerView(t.state, "a", t.now, t.players).myPlace).toBe(3);
    t.expire();
    expect(t.state.phase).toBe("final");
    expect(t.eventsOf("game_over")).toEqual([{ type: "game_over", winnerIds: ["c"] }]);
    expect(t.state.standings?.map((l) => [l.playerId, l.place, l.chips, l.net])).toEqual([
      ["c", 1, 1300, null],
      ["b", 2, 0, null],
      ["a", 3, 0, null],
    ]);
    expect(roomScores(t.state, ["a", "b", "c"])).toEqual({ a: 1, b: 2, c: 3 });
  });

  it("ties players eliminated with the same stack", () => {
    const t = allIn({ a: 200, b: 200 });
    expect(t.state.result?.eliminated.map((e) => e.place)).toEqual([2, 2]);
    t.expire();
    expect(roomScores(t.state, ["a", "b", "c"])).toEqual({ a: 2, b: 2, c: 3 });
  });

  it("takes the eliminated off the table, to watch only", () => {
    const t = new Table(["a", "b", "c", "d"], { mode: "tournament" });
    t.setStack("d", 100);
    t.start();
    t.rig({ a: "As Ah", b: "2s 3h", c: "4s 5h", d: "Ks Kh" }, "7c 8d 9h Js 2c");
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    t.act({ type: "fold" });
    t.act({ type: "fold" });
    t.toResult();
    expect(t.state.result?.eliminated).toEqual([{ playerId: "d", place: 4 }]);
    t.nextHand();
    expect(t.state.seats.map((s) => s.playerId)).toEqual(["a", "b", "c"]);
    const view = buildPlayerView(t.state, "d", t.now, t.players);
    expect(view).toMatchObject({ me: null, myPlace: 4 });
    t.join("d");
    t.join("z");
    expect(t.state.seats).toHaveLength(3);
  });

  it("places who leaves or is removed, and scores the removed with nothing", () => {
    const t = new Table(["a", "b", "c"], { mode: "tournament" });
    t.start();
    t.refused("b", { type: "rebuy" });
    t.refused("b", { type: "sit_out" });
    t.ok("a", { type: "remove", playerId: "c" });
    t.leave("b");
    t.expire();
    expect(t.state.phase).toBe("final");
    expect(t.state.standings?.map((l) => [l.playerId, l.place])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    // "b" left the room: not ranked.
    expect(roomScores(t.state, ["a", "c"])).toEqual({ a: 3, c: 0 });
  });

  it("places by chips when ended early", () => {
    const t = new Table(["a", "b", "c"], { mode: "tournament" });
    t.start();
    t.ok("a", { type: "end" });
    t.foldOut();
    t.expire();
    expect(t.state.standings?.map((l) => [l.playerId, l.place])).toEqual([
      ["c", 1],
      ["a", 2],
      ["b", 3],
    ]);
  });
});
