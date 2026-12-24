/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { drawStones } from "./bag";
import { FLOOR_SLOTS, MAX_ROUNDS, PILES_BY_SEATS, STONES_PER_PILE } from "./constants";
import {
  advanceFromTiling,
  applyInput,
  createInitialState,
  finalScores,
  parseInput,
  removeSeat,
  startRound,
  tileRound,
} from "./rules";
import { makeCtx, playingState, stonesOf } from "./test-helpers";
import { wallCol, type Color, type Input, type Source } from "./types";

const take = (source: Source, color: Color, target: number | "floor"): Input => ({
  type: "take",
  source,
  color,
  target,
});

describe("caleidoscopio setup", () => {
  it("builds the bag by table size and deals the piles of round 1", () => {
    const small = createInitialState([{ id: "a" }, { id: "b" }], seededRandom(1));
    expect(small.bag).toHaveLength(100);
    expect(createInitialState(["a", "b", "c", "d", "e"].map((id) => ({ id })), seededRandom(1)).bag).toHaveLength(120);
    const events = startRound(small, makeCtx());
    expect(small.factories).toHaveLength(PILES_BY_SEATS[2]!);
    expect(small.factories.every((p) => p.length === STONES_PER_PILE)).toBe(true);
    expect(small.bag).toHaveLength(100 - 5 * STONES_PER_PILE);
    expect(small.turnId).toBe("a");
    expect(events.map((e) => e.type)).toEqual(["round_start", "turn"]);
    expect(stonesOf(small)).toBe(100);
  });

  it("refills the bag from the discard when it runs out", () => {
    const s = { bag: ["red"] as Color[], discard: ["blue", "blue", "black"] as Color[] };
    const drawn = drawStones(s, 3, seededRandom(2));
    expect(drawn).toHaveLength(3);
    expect(drawn[0]).toBe("red");
    expect(s.bag.length + s.discard.length).toBe(1);
    expect(drawStones({ bag: [], discard: [] }, 4, seededRandom(1))).toEqual([]);
  });
});

describe("caleidoscopio turn", () => {
  const fresh = () => playingState(["a", "b", "c"], [["red", "red", "blue", "blue"], ["black", "black", "black", "white"]]);

  it("takes every stone of a color, pushes the rest to the center and passes the turn", () => {
    const s = fresh();
    const r = applyInput(s, "a", take(0, "red", 1), makeCtx());
    expect(r.ok).toBe(true);
    expect(s.boards["a"]!.lines[1]).toEqual({ color: "red", count: 2 });
    expect(s.factories[0]).toEqual([]);
    expect(s.center).toEqual(["blue", "blue"]);
    expect(s.turnId).toBe("b");
    expect(s.turnNo).toBe(1);
    if (r.ok) {
      expect(r.events[0]).toMatchObject({ type: "took", count: 2, toFloor: 0, tookMarker: false, completed: true });
      expect(r.events[1]).toEqual({ type: "turn", playerId: "b" });
    }
  });

  it("overflow goes to the floor", () => {
    const s = fresh();
    applyInput(s, "a", take(1, "black", 0), makeCtx());
    expect(s.boards["a"]!.lines[0]).toEqual({ color: "black", count: 1 });
    expect(s.boards["a"]!.floor).toEqual(["black", "black"]);
  });

  it("the first pick from the center takes the marker onto the floor, first", () => {
    const s = fresh();
    applyInput(s, "a", take(0, "red", 1), makeCtx());
    const r = applyInput(s, "b", take("center", "blue", 2), makeCtx());
    expect(r.ok).toBe(true);
    expect(s.boards["b"]!.floor).toEqual(["marker"]);
    expect(s.boards["b"]!.lines[2]).toEqual({ color: "blue", count: 2 });
    expect(s.markerInCenter).toBe(false);
    expect(s.markerHolderId).toBe("b");
    if (r.ok) expect(r.events[0]).toMatchObject({ tookMarker: true });
  });

  it("with a full floor the marker does not enter and the extra stones are discarded", () => {
    const s = fresh();
    s.center = ["white", "white"];
    s.boards["a"]!.floor = Array.from({ length: FLOOR_SLOTS }, () => "red" as Color);
    applyInput(s, "a", take("center", "white", "floor"), makeCtx());
    expect(s.boards["a"]!.floor).toHaveLength(FLOOR_SLOTS);
    expect(s.discard).toEqual(["white", "white"]);
    expect(s.markerHolderId).toBe("a");
  });

  it("refuses invalid moves with a reason, leaving the state untouched", () => {
    const s = fresh();
    const before = JSON.stringify(s);
    const cases: [string, Input, string][] = [
      ["b", take(0, "red", 1), "Não é a sua vez"],
      ["a", take(0, "white", 1), "Esse forno não tem essa cor"],
      ["a", take("center", "red", 1), "O meio não tem essa cor"],
      ["z", take(0, "red", 1), "Você não está nesta partida"],
    ];
    for (const [id, input, error] of cases) {
      expect(applyInput(s, id, input, makeCtx())).toEqual({ ok: false, error });
    }
    s.boards["a"]!.lines[1] = { color: "blue", count: 1 };
    const r = applyInput(s, "a", take(0, "red", 1), makeCtx());
    expect(r).toEqual({ ok: false, error: "Essa fileira já tem outra cor" });
    s.boards["a"]!.lines[1] = { color: null, count: 0 };
    s.boards["a"]!.wall[1]![wallCol(1, "red")] = true;
    expect(applyInput(s, "a", take(0, "red", 1), makeCtx())).toMatchObject({ ok: false });
    s.boards["a"]!.wall[1]![wallCol(1, "red")] = false;
    expect(JSON.stringify(s)).toBe(before);
    s.phase = "tiling";
    expect(applyInput(s, "a", take(0, "red", 1), makeCtx())).toMatchObject({ ok: false });
  });

  it("focus is only for the player on turn and needs a stocked source", () => {
    const s = fresh();
    expect(applyInput(s, "a", { type: "focus", source: 0, color: "red" }, makeCtx()).ok).toBe(true);
    expect(s.focus).toEqual({ playerId: "a", source: 0, color: "red" });
    expect(applyInput(s, "b", { type: "focus", source: 0, color: "red" }, makeCtx()).ok).toBe(false);
    expect(applyInput(s, "a", { type: "focus", source: 5, color: "red" }, makeCtx()).ok).toBe(false);
    expect(applyInput(s, "a", { type: "focus", source: null, color: null }, makeCtx()).ok).toBe(true);
    applyInput(s, "a", { type: "focus", source: 1, color: "black" }, makeCtx());
    applyInput(s, "a", take(0, "red", 1), makeCtx());
    expect(s.focus).toBeNull();
  });
});

describe("caleidoscopio round end", () => {
  it("tiles when the last stone is taken, scores adjacency and the floor", () => {
    const s = playingState(["a", "b"], [["red"]], [], false);
    s.markerHolderId = "b";
    s.boards["a"]!.wall[0] = [false, false, false, true, true]; // (0,3),(0,4) filled
    s.boards["a"]!.lines[1] = { color: "blue", count: 2 }; // full line, lands on (1, wallCol(1,blue))
    s.boards["a"]!.floor = ["red", "red"];
    s.boards["a"]!.score = 10;
    const col = wallCol(0, "red");
    expect(col).toBe(2);
    const r = applyInput(s, "a", take(0, "red", 0), makeCtx());
    expect(r.ok).toBe(true);
    expect(s.phase).toBe("tiling");
    // red at (0,2) joins (0,3),(0,4): 3 points; blue at (1,4): column with (0,4) = 2 points; floor -2
    const line = s.lastTiling!.lines.find((l) => l.playerId === "a")!;
    expect(line.placements).toEqual([
      { row: 0, col: 2, color: "red", points: 3 },
      { row: 1, col: wallCol(1, "blue"), color: "blue", points: 2 },
    ]);
    expect(line.floorPenalty).toBe(-2);
    expect(line).toMatchObject({ scoreBefore: 10, scoreAfter: 13 });
    expect(s.boards["a"]!.score).toBe(13);
    expect(s.boards["a"]!.floor).toEqual([]);
    expect(s.discard.sort()).toEqual(["blue", "red", "red"]);
    expect(s.lastTiling!.round).toBe(1);
    expect(s.endTriggered).toBe(false);
  });

  it("never drops below 0 and keeps the marker out of the discard", () => {
    const s = playingState(["a", "b"], [["red"]], [], false);
    s.boards["b"]!.floor = ["marker", "blue", "blue"];
    s.boards["b"]!.score = 1;
    tileRound(s);
    expect(s.boards["b"]!.score).toBe(0);
    expect(s.discard).toEqual(["blue", "blue"]);
  });

  it("the marker holder starts the next round and the marker returns to the center", () => {
    const s = playingState(["a", "b", "c"], [["red"]], [], false);
    s.markerHolderId = "c";
    s.bag = Array.from({ length: 60 }, () => "white" as Color);
    tileRound(s);
    const events = advanceFromTiling(s, makeCtx());
    expect(s.phase).toBe("playing");
    expect(s.round).toBe(2);
    expect(s.startPlayerId).toBe("c");
    expect(s.turnId).toBe("c");
    expect(s.markerInCenter).toBe(true);
    expect(s.markerHolderId).toBeNull();
    expect(events.map((e) => e.type)).toEqual(["round_start", "turn"]);
  });

  it("nobody took the marker: the same player starts again", () => {
    const s = playingState(["a", "b"], [["red"]], [], true);
    s.startPlayerId = "b";
    s.bag = Array.from({ length: 40 }, () => "white" as Color);
    tileRound(s);
    advanceFromTiling(s, makeCtx());
    expect(s.turnId).toBe("b");
  });

  it("a complete wall row ends the match after tiling, with bonuses and ranking", () => {
    const s = playingState(["a", "b"], [["red"]], [], false);
    s.boards["a"]!.wall[0] = [true, true, false, true, true];
    s.boards["a"]!.score = 3;
    s.boards["b"]!.score = 4;
    s.bag = Array.from({ length: 40 }, () => "white" as Color);
    applyInput(s, "a", take(0, "red", 0), makeCtx());
    expect(s.phase).toBe("tiling");
    expect(s.endTriggered).toBe(true);
    expect(s.boards["a"]!.score).toBe(3 + 5);
    const events = advanceFromTiling(s, makeCtx());
    expect(events).toEqual([{ type: "game_over", winnerIds: ["a"] }]);
    expect(s.phase).toBe("final");
    expect(s.endBonuses[0]).toMatchObject({ playerId: "a", rows: 1, bonus: 2, finalScore: 10, position: 1 });
    expect(s.endBonuses[1]).toMatchObject({ playerId: "b", finalScore: 4, position: 2 });
    expect(finalScores(s, ["a", "b", "x"])).toEqual({ a: 10.5, b: 4, x: 0 });
  });

  it("the match also ends at MAX_ROUNDS, and when no stones are left to deal", () => {
    const s = playingState(["a", "b"], [["red"]], [], false);
    s.round = MAX_ROUNDS;
    tileRound(s);
    expect(s.endTriggered).toBe(true);
    const t = playingState(["a", "b"], [["red"]], [], false);
    tileRound(t);
    t.discard = [];
    t.bag = [];
    advanceFromTiling(t, makeCtx());
    expect(t.phase).toBe("final");
  });

  it("ties on score and rows share the win", () => {
    const s = playingState(["a", "b"], [["red"]], [], false);
    s.phase = "tiling";
    s.boards["a"]!.score = 7;
    s.boards["b"]!.score = 7;
    advanceFromTiling(s, makeCtx());
    expect(s.winnerIds.sort()).toEqual(["a", "b"]);
  });
});

describe("caleidoscopio leaving", () => {
  it("a removed seat is skipped and, with 2 seats left, the game goes on", () => {
    const s = playingState(["a", "b", "c"], [["red", "red", "blue", "blue"], ["black"]]);
    s.turnId = "b";
    const events = removeSeat(s, "b");
    expect(s.removedIds).toEqual(["b"]);
    expect(s.turnId).toBe("c");
    expect(events).toEqual([{ type: "turn", playerId: "c" }]);
    applyInput(s, "c", take(0, "red", 1), makeCtx());
    expect(s.turnId).toBe("a");
    applyInput(s, "a", take(1, "black", 0), makeCtx());
    expect(s.turnId).toBe("c");
  });

  it("with fewer than 2 seats the match ends at once", () => {
    const s = playingState(["a", "b"], [["red"]]);
    s.boards["a"]!.score = 5;
    const events = removeSeat(s, "b");
    expect(s.phase).toBe("final");
    expect(events[0]).toMatchObject({ type: "game_over", winnerIds: ["a"] });
    expect(s.endBonuses.map((l) => l.playerId)).toEqual(["a", "b"]);
    expect(removeSeat(s, "b")).toEqual([]);
  });

  it("removed seats do not tile and the next round skips them", () => {
    const s = playingState(["a", "b", "c"], [["red"]], [], false);
    s.markerHolderId = "b";
    s.bag = Array.from({ length: 60 }, () => "white" as Color);
    s.boards["b"]!.lines[0] = { color: "red", count: 1 };
    removeSeat(s, "b");
    tileRound(s);
    expect(s.lastTiling!.lines.map((l) => l.playerId)).toEqual(["a", "c"]);
    expect(s.boards["b"]!.lines[0]).toEqual({ color: "red", count: 1 });
    advanceFromTiling(s, makeCtx());
    expect(s.turnId).toBe("c");
  });
});

describe("caleidoscopio parseInput", () => {
  it("accepts well-formed inputs and rejects the rest", () => {
    expect(parseInput({ type: "take", source: "center", color: "red", target: "floor" })).toEqual({
      type: "take",
      source: "center",
      color: "red",
      target: "floor",
    });
    expect(parseInput({ type: "take", source: 12, color: "blue", target: 4 })).not.toBeNull();
    expect(parseInput({ type: "focus", source: null, color: null })).toEqual({ type: "focus", source: null, color: null });
    expect(parseInput({ type: "focus", source: 3, color: "white" })).not.toBeNull();
    for (const bad of [
      null,
      "take",
      { type: "take", source: 13, color: "red", target: 0 },
      { type: "take", source: -1, color: "red", target: 0 },
      { type: "take", source: 1.5, color: "red", target: 0 },
      { type: "take", source: 0, color: "green", target: 0 },
      { type: "take", source: 0, color: "red", target: 5 },
      { type: "take", source: 0, color: "red" },
      { type: "focus", source: "x", color: null },
      { type: "focus", source: 0, color: "pink" },
      { type: "focus", source: 0 },
      { type: "nope" },
    ]) {
      expect(parseInput(bad)).toBeNull();
    }
  });
});
