import { describe, expect, it } from "vitest";
import { makePlayer } from "@party-games/game-sdk/testing";
import { buildHostView, buildPlayerView } from "./views";
import { playingState } from "./test-helpers";

const state = () => playingState(["a", "b", "c"], [["red", "red", "blue", "blue"], []], ["white"]);

describe("caleidoscopio views", () => {
  it("host view hides the bag (only counts) and flags the turn", () => {
    const s = state();
    s.bag = ["red", "blue"];
    s.discard = ["black"];
    const view = buildHostView(s, { nextInMs: 123 });
    expect(view).toMatchObject({ bagCount: 2, discardCount: 1, turnId: "a", nextInMs: null, phase: "playing" });
    expect(JSON.stringify(view)).not.toContain('"bag"');
    expect(view.seats.map((x) => [x.playerId, x.isStart])).toEqual([["a", true], ["b", false], ["c", false]]);
  });

  it("the player view always carries options, even out of turn", () => {
    const s = state();
    const mine = buildPlayerView(s, makePlayer("a"), { nextInMs: null });
    const other = buildPlayerView(s, makePlayer("b"), { nextInMs: null });
    expect(mine).toMatchObject({ myTurn: true, spectator: false });
    expect(other).toMatchObject({ myTurn: false, spectator: false });
    expect(other.options.length).toBe(mine.options.length);
    expect(other.options.length).toBeGreaterThan(0);
    expect(other.myBoard).toBe(s.boards["b"]);
  });

  it("spectators and removed seats get no options; time shows in tiling and final", () => {
    const s = state();
    s.removedIds.push("c");
    const spectator = buildPlayerView(s, makePlayer("z"), { nextInMs: null });
    expect(spectator).toMatchObject({ spectator: true, myBoard: null, options: [], myTurn: false });
    expect(buildPlayerView(s, makePlayer("c"), { nextInMs: null }).options).toEqual([]);
    expect(buildHostView(s, { nextInMs: null }).seats[2]).toMatchObject({ removed: true });
    s.phase = "tiling";
    const view = buildPlayerView(s, makePlayer("a"), { nextInMs: 4000 });
    expect(view).toMatchObject({ nextInMs: 4000, turnId: null, options: [] });
  });

  it("flags the autopilot and the start seat after the marker moved", () => {
    const s = state();
    s.autopilotIds = ["b"];
    s.markerHolderId = "c";
    const view = buildPlayerView(s, makePlayer("b"), { nextInMs: null });
    expect(view.autopilot).toBe(true);
    expect(view.seats.find((x) => x.isStart)?.playerId).toBe("c");
  });
});
