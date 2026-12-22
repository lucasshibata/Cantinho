/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known state */
import { describe, expect, it } from "vitest";
import { PENALTY_TILES, RACK_SIZE } from "./constants";
import {
  advanceFromRoundEnd,
  applyInput,
  createInitialState,
  finalScores,
  handleTimeout,
  parseInput,
  removeSeat,
  startRound,
} from "./rules";
import { makeCtx, meld, playing, tilesOf } from "./test-helpers";
import { ALL_TILE_IDS } from "./tiles";
import type { Input, State } from "./types";

const ctx = makeCtx();
const apply = (s: State, id: string, input: Input) => applyInput(s, id, input, ctx);
const err = (s: State, id: string, input: Input) => {
  const r = apply(s, id, input);
  return r.ok ? null : r.error;
};
const sorted = (ids: string[]) => [...ids].sort();

describe("parseInput", () => {
  it("accepts well-formed inputs and rejects the rest", () => {
    expect(parseInput({ type: "start" })).toEqual({ type: "start" });
    expect(parseInput({ type: "move", tileIds: ["r7a"], to: { kind: "new" } })).not.toBeNull();
    expect(parseInput({ type: "move", tileIds: ["r7a"], to: { kind: "meld", meldId: "m1", index: 2 } })).not.toBeNull();
    expect(parseInput({ type: "move", tileIds: ["zz"], to: { kind: "new" } })).toBeNull();
    expect(parseInput({ type: "move", tileIds: ["r7a"], to: { kind: "meld", meldId: "m1", index: -1 } })).toBeNull();
    expect(parseInput({ type: "move", tileIds: ["r7a"], to: { kind: "meld" } })).toBeNull();
    expect(parseInput({ type: "confirm", seq: 1.5 })).toBeNull();
    expect(parseInput({ type: "draw", seq: 3 })).toEqual({ type: "draw", seq: 3 });
    expect(parseInput({ type: "set_options", options: { turnSeconds: 45, rounds: 1, botLevel: "easy" } })).toBeNull();
    expect(parseInput({ type: "set_options", options: { turnSeconds: null, rounds: 3, botLevel: "hard" } })).not.toBeNull();
    expect(parseInput({ type: "nope" })).toBeNull();
    expect(parseInput(null)).toBeNull();
  });
});

describe("setup and rounds", () => {
  const setup = () => createInitialState([{ id: "a" }, { id: "b" }, { id: "c" }]);

  it("only the configurer sets options and starts", () => {
    const s = setup();
    const options = { turnSeconds: 60 as const, rounds: 3, botLevel: "easy" as const };
    expect(err(s, "b", { type: "set_options", options })).toMatch(/VIP/);
    expect(apply(s, "a", { type: "set_options", options }).ok).toBe(true);
    expect(s.totalRounds).toBe(3);
    expect(err(s, "b", { type: "start" })).toMatch(/VIP/);
    expect(apply(s, "a", { type: "start" }).ok).toBe(true);
    expect(s.phase).toBe("playing");
    expect(err(s, "a", { type: "start" })).toMatch(/agora/);
  });

  it("deals 14 tiles to each seat and keeps all 106 tiles", () => {
    const s = setup();
    startRound(s, ctx);
    for (const id of ["a", "b", "c"]) expect(s.racks[id]).toHaveLength(RACK_SIZE);
    expect(s.pool).toHaveLength(106 - 3 * RACK_SIZE);
    expect(sorted(tilesOf(s))).toEqual(sorted([...ALL_TILE_IDS]));
    expect(s.turn?.playerId).toBe(s.seatIds[s.startSeatIndex]);
    expect(s.turn?.deadlineAt).toBe(90_000);
  });

  it("rotates the starting seat each round and skips removed seats", () => {
    const s = setup();
    startRound(s, ctx);
    const first = s.startSeatIndex;
    s.phase = "round_end";
    advanceFromRoundEnd(s, ctx);
    expect(s.startSeatIndex).toBe((first + 1) % 3);
    s.phase = "round_end";
    s.removedIds.push(s.seatIds[(first + 2) % 3] as string);
    advanceFromRoundEnd(s, ctx);
    expect(s.removedIds).not.toContain(s.turn?.playerId);
  });

  it("no time limit leaves no deadline", () => {
    const s = playing({ turnSeconds: null });
    expect(s.turn?.deadlineAt).toBeNull();
  });
});

describe("move", () => {
  const rack = ["r7a", "b7a", "k7a", "y7a", "r1a", "r2a", "r3a"];

  it("builds melds in the draft and arranges the destination", () => {
    const s = playing({ racks: { a: rack, b: [] } });
    apply(s, "a", { type: "move", tileIds: ["k7a"], to: { kind: "new" } });
    const id = s.turn!.table[0]!.id;
    apply(s, "a", { type: "move", tileIds: ["r7a"], to: { kind: "meld", meldId: id } });
    apply(s, "a", { type: "move", tileIds: ["b7a"], to: { kind: "meld", meldId: id, index: 0 } });
    expect(s.turn!.table[0]!.tiles).toEqual(["r7a", "b7a", "k7a"]); // group sorted by color
    expect(s.turn!.rack).not.toContain("r7a");
    expect(s.racks.a).toEqual(rack); // committed rack untouched
    expect(s.table).toEqual([]);
  });

  it("inserts a run tile at the requested index", () => {
    const s = playing({ racks: { a: rack, b: [] } });
    apply(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "new" } });
    const id = s.turn!.table[0]!.id;
    apply(s, "a", { type: "move", tileIds: ["r3a"], to: { kind: "meld", meldId: id } });
    apply(s, "a", { type: "move", tileIds: ["r2a"], to: { kind: "meld", meldId: id, index: 1 } });
    expect(s.turn!.table[0]!.tiles).toEqual(["r1a", "r2a", "r3a"]);
  });

  it("removes empty melds and returns rack tiles to the rack", () => {
    const s = playing({ racks: { a: rack, b: [] } });
    apply(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "new" } });
    expect(s.turn!.table).toHaveLength(1);
    apply(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "rack" } });
    expect(s.turn!.table).toHaveLength(0);
    expect(s.turn!.rack).toContain("r1a");
  });

  it("never sends a table tile back to the rack", () => {
    const s = playing({
      racks: { a: ["b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
      opened: { a: true },
    });
    expect(err(s, "a", { type: "move", tileIds: ["r3a"], to: { kind: "rack" } })).toMatch(/não voltam/);
  });

  it("before opening may move table tiles in the draft (the confirm checks the opening meld)", () => {
    const s = playing({ racks: { a: ["r4a"], b: [] }, table: [meld("m1", "r1a", "r2a", "r3a")] });
    expect(err(s, "a", { type: "move", tileIds: ["r4a"], to: { kind: "meld", meldId: "m1" } })).toBeNull();
    expect(err(s, "a", { type: "confirm", seq: s.turn!.seq })).toMatch(/Para abrir/);
    expect(err(s, "a", { type: "move", tileIds: ["r3a"], to: { kind: "new" } })).toBeNull();
  });

  it("after opening can split and rearrange the table", () => {
    const s = playing({
      racks: { a: ["b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a", "r4a")],
      opened: { a: true },
    });
    expect(apply(s, "a", { type: "move", tileIds: ["r4a"], to: { kind: "new" } }).ok).toBe(true);
    expect(s.turn!.table.map((m) => m.tiles)).toEqual([["r1a", "r2a", "r3a"], ["r4a"]]);
  });

  it("re-arranges the meld a tile leaves (a group turned into a run)", () => {
    const s = playing({
      racks: { a: ["r9a", "r11a"], b: [] },
      table: [meld("m1", "r10a", "b10a", "k10a")],
      opened: { a: true },
    });
    apply(s, "a", { type: "move", tileIds: ["r9a"], to: { kind: "meld", meldId: "m1" } });
    apply(s, "a", { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: "m1" } });
    apply(s, "a", { type: "move", tileIds: ["b10a"], to: { kind: "new" } });
    apply(s, "a", { type: "move", tileIds: ["k10a"], to: { kind: "meld", meldId: "m100" } });
    expect(s.turn!.table.find((m) => m.id === "m1")!.tiles).toEqual(["r9a", "r10a", "r11a"]);
  });

  describe("several tiles at once", () => {
    const run = () =>
      playing({
        racks: { a: ["r6b", "b7a", "k7a", "b1a"], b: [] },
        table: [meld("m1", "r3a", "r4a", "r5a", "r6a", "r7a", "r8a", "r9a"), meld("m2", "y1a", "y2a", "y3a")],
        opened: { a: true },
      });
    const tables = (s: ReturnType<typeof run>) => s.turn!.table.map((m) => m.tiles);

    it("moves tiles of the table and the rack together to a new meld", () => {
      const s = run();
      apply(s, "a", { type: "move", tileIds: ["r9a", "r8a", "r7a"], to: { kind: "new" } });
      expect(tables(s)).toEqual([["r3a", "r4a", "r5a", "r6a"], ["r7a", "r8a", "r9a"], ["y1a", "y2a", "y3a"]]);
      apply(s, "a", { type: "move", tileIds: ["r6a", "r6b"], to: { kind: "new" } });
      expect(tables(s).at(-1)).toEqual(["r6a", "r6b"]);
      expect(s.turn!.rack).toEqual(["b7a", "k7a", "b1a"]);
    });

    it("moves several tiles into another meld", () => {
      const s = playing({
        racks: { a: ["r8b"], b: [] },
        table: [meld("m1", "r6a", "r7a", "r8a"), meld("m2", "r3a", "r4a", "r5a")],
        opened: { a: true },
      });
      apply(s, "a", { type: "move", tileIds: ["r6a", "r7a"], to: { kind: "meld", meldId: "m2", index: 0 } });
      expect(tables(s)).toEqual([["r8a"], ["r3a", "r4a", "r5a", "r6a", "r7a"]]);
    });

    it("splits a run in two when the dropped tile only fits that way", () => {
      const s = run();
      apply(s, "a", { type: "move", tileIds: ["r6b"], to: { kind: "meld", meldId: "m1", index: 3 } });
      expect(tables(s).slice(0, 2)).toEqual([["r3a", "r4a", "r5a", "r6b"], ["r6a", "r7a", "r8a", "r9a"]]);
      expect(err(s, "a", { type: "confirm", seq: s.turn!.seq })).toBeNull();
    });

    it("does not split without a chosen place (bots)", () => {
      const s = run();
      apply(s, "a", { type: "move", tileIds: ["r6b"], to: { kind: "meld", meldId: "m1" } });
      expect(tables(s)).toHaveLength(2);
    });

    it("refuses the whole group when one tile cannot go, changing nothing", () => {
      const s = run();
      expect(err(s, "a", { type: "move", tileIds: ["r6b", "r9a"], to: { kind: "rack" } })).toMatch(/não voltam/);
      expect(err(s, "a", { type: "move", tileIds: ["r6b", "k13a"], to: { kind: "new" } })).toMatch(/não está/);
      expect(tables(s)).toHaveLength(2);
      expect(s.turn!.rack).toHaveLength(4);
    });

    it("rejects empty, repeated or unknown lists when parsing", () => {
      for (const tileIds of [[], ["r7a", "r7a"], ["r7a", "zz"], "r7a", undefined]) {
        expect(parseInput({ type: "move", tileIds, to: { kind: "new" } })).toBeNull();
      }
    });
  });

  it("marks what each player changed until their next turn", () => {
    const s = playing({
      racks: { a: ["r5a", "b1a"], b: ["r9a", "b2a"] },
      table: [meld("m1", "r1a", "r2a", "r3a", "r4a"), meld("m2", "r6a", "r7a", "r8a")],
      pool: ["k1a", "k2a", "k3a"],
      opened: { a: true, b: true },
    });
    apply(s, "a", { type: "move", tileIds: ["r4a", "r5a"], to: { kind: "meld", meldId: "m2", index: 0 } });
    expect(s.marks).toEqual({});
    apply(s, "a", { type: "confirm", seq: s.turn!.seq });
    expect(s.marks).toEqual({
      r4a: { playerId: "a", kind: "moved" },
      r5a: { playerId: "a", kind: "placed" },
    });
    apply(s, "b", { type: "move", tileIds: ["r9a"], to: { kind: "meld", meldId: "m2" } });
    apply(s, "b", { type: "confirm", seq: s.turn!.seq });
    // a's turn again: a's marks are gone, b's stay
    expect(s.marks).toEqual({ r9a: { playerId: "b", kind: "placed" } });
  });

  it("refuses unknown tiles, unknown melds and players off turn", () => {
    const s = playing({ racks: { a: ["r1a"], b: ["r2a"] } });
    expect(err(s, "a", { type: "move", tileIds: ["r2a"], to: { kind: "new" } })).toMatch(/não está/);
    expect(err(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "meld", meldId: "zz" } })).toMatch(/não existe/);
    expect(err(s, "b", { type: "move", tileIds: ["r2a"], to: { kind: "new" } })).toMatch(/Não é a sua vez/);
  });

  it("undo restores the committed table and rack without penalty", () => {
    const s = playing({ racks: { a: rack, b: [] } });
    apply(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "new" } });
    expect(apply(s, "a", { type: "undo" }).ok).toBe(true);
    expect(s.turn!.table).toEqual([]);
    expect(sorted(s.turn!.rack)).toEqual(sorted(rack));
  });
});

describe("confirm", () => {
  const make = () =>
    playing({ racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: ["k5a", "k6a"] }, pool: ["y1a", "y2a", "y3a", "y4a"] });
  const place = (s: State) => {
    apply(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
    const id = s.turn!.table[0]!.id;
    apply(s, "a", { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: id } });
    apply(s, "a", { type: "move", tileIds: ["r12a"], to: { kind: "meld", meldId: id } });
  };

  it("commits a valid draft, opens the player and passes the turn", () => {
    const s = make();
    place(s);
    const seq = s.turn!.seq;
    const r = apply(s, "a", { type: "confirm", seq });
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["played", "turn"]);
    expect(s.table.map((m) => m.tiles)).toEqual([["r10a", "r11a", "r12a"]]);
    expect(s.racks.a).toEqual(["b1a"]);
    expect(s.opened.a).toBe(true);
    expect(s.turn?.playerId).toBe("b");
    expect(s.lastAction).toEqual({ type: "played", playerId: "a", tiles: 3, opened: true });
  });

  it("refuses an invalid confirm with the reason and keeps the draft", () => {
    const s = make();
    apply(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
    const before = JSON.stringify(s.turn);
    expect(err(s, "a", { type: "confirm", seq: s.turn!.seq })).toMatch(/Conjunto inválido/);
    expect(JSON.stringify(s.turn)).toBe(before);
    expect(s.turn?.playerId).toBe("a");
  });

  it("refuses a stale seq", () => {
    const s = make();
    place(s);
    expect(err(s, "a", { type: "confirm", seq: s.turn!.seq + 1 })).toMatch(/já passou/);
  });

  it("emptying the rack ends the round: winner takes the losers' points", () => {
    const s = playing({
      racks: { a: ["r10a", "r11a", "r12a"], b: ["k5a", "j1"] },
      pool: ["y1a"],
    });
    place(s);
    const r = apply(s, "a", { type: "confirm", seq: s.turn!.seq });
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["played", "round_end", "game_over"]);
    expect(s.phase).toBe("final");
    expect(s.scores).toEqual({ a: 35, b: -35 });
    expect(s.winnerIds).toEqual(["a"]);
    expect(s.roundResults[0]).toMatchObject({ reason: "emptied", winnerIds: ["a"] });
    expect(finalScores(s, ["a", "b", "x"])).toEqual({ a: 35, b: 0, x: 0 });
  });

  it("with more rounds goes to round_end and the next round starts on request", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "r12a"], b: ["k5a"] }, pool: ["y1a"], rounds: 2 });
    place(s);
    apply(s, "a", { type: "confirm", seq: s.turn!.seq });
    expect(s.phase).toBe("round_end");
    expect(err(s, "b", { type: "next_round" })).toMatch(/VIP/);
    expect(apply(s, "a", { type: "next_round" }).ok).toBe(true);
    expect(s.phase).toBe("playing");
    expect(s.round).toBe(2);
    expect(s.scores.a).toBe(5);
    expect(s.opened).toEqual({ a: false, b: false });
  });
});

describe("draw and passing", () => {
  it("draws one tile from the end of the pool and passes the turn", () => {
    const s = playing({ racks: { a: ["r1a"], b: ["r2a"] }, pool: ["y1a", "y2a"] });
    apply(s, "a", { type: "move", tileIds: ["r1a"], to: { kind: "new" } });
    expect(err(s, "a", { type: "draw", seq: s.turn!.seq })).toMatch(/Devolva/);
    apply(s, "a", { type: "undo" });
    const r = apply(s, "a", { type: "draw", seq: s.turn!.seq });
    expect(r.ok && r.events[0]).toEqual({ type: "drew", playerId: "a" });
    expect(s.racks.a).toEqual(["r1a", "y2a"]);
    expect(s.pool).toEqual(["y1a"]);
    expect(s.lastDrawn.a).toEqual(["y2a"]);
    expect(s.turn?.playerId).toBe("b");
  });

  it("drawing discards a rearranged table (no rack tile placed)", () => {
    const s = playing({
      racks: { a: ["r1a"], b: [] },
      table: [meld("m1", "b1a", "b2a", "b3a", "b4a")],
      opened: { a: true },
      pool: ["y1a"],
    });
    apply(s, "a", { type: "move", tileIds: ["b4a"], to: { kind: "new" } });
    expect(apply(s, "a", { type: "draw", seq: s.turn!.seq }).ok).toBe(true);
    expect(s.table[0]!.tiles).toHaveLength(4);
  });

  it("with an empty pool drawing is passing, and a full lap of passes blocks the round", () => {
    const s = playing({ racks: { a: ["r5a"], b: ["r2a", "k1a"] }, pool: [] });
    const r1 = apply(s, "a", { type: "draw", seq: s.turn!.seq });
    expect(r1.ok && r1.events[0]).toEqual({ type: "passed", playerId: "a" });
    expect(s.consecutivePasses).toBe(1);
    expect(s.phase).toBe("playing");
    apply(s, "b", { type: "draw", seq: s.turn!.seq });
    expect(s.phase).toBe("final");
    expect(s.roundResults[0]).toMatchObject({ reason: "blocked", winnerIds: ["b"] });
    expect(s.scores).toEqual({ a: -2, b: 2 });
  });

  it("placing a tile resets the pass counter", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: ["k1a"] }, pool: [] });
    s.consecutivePasses = 1;
    for (const t of ["r10a", "r11a", "r12a"]) apply(s, "a", { type: "move", tileIds: [t], to: { kind: s.turn!.table.length ? "meld" : "new", meldId: s.turn!.table[0]?.id } as never });
    apply(s, "a", { type: "confirm", seq: s.turn!.seq });
    expect(s.consecutivePasses).toBe(0);
  });
});

describe("timeout (rule 9)", () => {
  it("untouched draft = draw", () => {
    const s = playing({ racks: { a: ["r1a"], b: ["r2a"] }, pool: ["y1a"] });
    const events = handleTimeout(s, ctx);
    expect(events[0]).toEqual({ type: "drew", playerId: "a" });
    expect(s.racks.a).toEqual(["r1a", "y1a"]);
  });

  it("valid draft = confirms by itself", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: ["k1a"] }, pool: ["y1a"] });
    apply(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
    const id = s.turn!.table[0]!.id;
    apply(s, "a", { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: id } });
    apply(s, "a", { type: "move", tileIds: ["r12a"], to: { kind: "meld", meldId: id } });
    expect(handleTimeout(s, ctx)[0]).toMatchObject({ type: "played", tiles: 3 });
    expect(s.table).toHaveLength(1);
  });

  it("invalid draft = table and rack restored, penalty tiles drawn", () => {
    const s = playing({
      racks: { a: ["r10a", "b1a"], b: ["k1a"] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
      pool: ["y1a", "y2a", "y3a", "y4a", "y5a"],
      opened: { a: true },
    });
    apply(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
    const events = handleTimeout(s, ctx);
    expect(events[0]).toEqual({ type: "penalty", playerId: "a", drawn: PENALTY_TILES });
    expect(s.racks.a).toHaveLength(2 + PENALTY_TILES);
    expect(s.racks.a).toContain("r10a");
    expect(s.table).toEqual([meld("m1", "r1a", "r2a", "r3a")]);
    expect(s.lastAction).toEqual({ type: "penalty", playerId: "a", drawn: PENALTY_TILES });
    expect(s.turn?.playerId).toBe("b");
  });

  it("penalty draws only what is left in the pool", () => {
    const s = playing({ racks: { a: ["r10a"], b: ["k1a"] }, pool: ["y1a"] });
    apply(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } });
    expect(handleTimeout(s, ctx)[0]).toEqual({ type: "penalty", playerId: "a", drawn: 1 });
    expect(s.pool).toEqual([]);
  });
});

describe("conservation across a long random-ish game", () => {
  it("keeps all 106 tiles through draws, plays and timeouts", () => {
    const s = createInitialState([{ id: "a" }, { id: "b" }, { id: "c" }]);
    startRound(s, ctx);
    for (let i = 0; i < 150 && s.phase === "playing"; i++) {
      handleTimeout(s, ctx);
      expect(tilesOf(s)).toHaveLength(106);
    }
    expect(sorted(tilesOf(s))).toEqual(sorted([...ALL_TILE_IDS]));
  });
});

describe("removeSeat", () => {
  const three = () => {
    const s = createInitialState([{ id: "a" }, { id: "b" }, { id: "c" }]);
    startRound(s, ctx);
    return s;
  };

  it("passes the turn when the seat on turn leaves, and drops its tiles", () => {
    const s = three();
    const on = s.turn!.playerId;
    removeSeat(s, on, ctx);
    expect(s.removedIds).toEqual([on]);
    expect(s.racks[on]).toEqual([]);
    expect(s.turn?.playerId).not.toBe(on);
    expect(s.lastAction).toEqual({ type: "left", playerId: on });
    expect(s.phase).toBe("playing");
  });

  it("a seat off turn leaving keeps the turn", () => {
    const s = three();
    const on = s.turn!.playerId;
    const other = s.seatIds.find((id) => id !== on) as string;
    removeSeat(s, other, ctx);
    expect(s.turn?.playerId).toBe(on);
  });

  it("with fewer than 2 seats the round is abandoned and the match ends", () => {
    const s = playing();
    const events = removeSeat(s, "b", ctx);
    expect(events.map((e) => e.type)).toEqual(["round_end", "game_over"]);
    expect(s.phase).toBe("final");
    expect(s.roundResults[0]).toMatchObject({ reason: "abandoned", winnerIds: [] });
    expect(s.scores).toEqual({ a: 0, b: 0 });
  });

  it("is a no-op for unknown or already removed seats", () => {
    const s = three();
    expect(removeSeat(s, "zzz", ctx)).toEqual([]);
    removeSeat(s, "a", ctx);
    expect(removeSeat(s, "a", ctx)).toEqual([]);
  });
});
