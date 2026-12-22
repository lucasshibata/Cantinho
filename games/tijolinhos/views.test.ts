/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known state */
import { makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { applyInput } from "./rules";
import { makeCtx, meld, playing } from "./test-helpers";
import { buildHostView, buildPlayerView } from "./views";

const env = { now: 10_000, nextInMs: null, configurerId: "a" };
const viewer = (id: string) => makePlayer(id);

describe("views", () => {
  const make = () =>
    playing({
      racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: ["k5a", "k6a"] },
      table: [meld("m1", "y1a", "y2a", "y3a")],
      pool: ["y9a"],
    });

  it("the TV never sees racks or the pool", () => {
    const view = buildHostView(make(), env);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/r10a|k5a|b1a|y9a/);
    expect(view.poolCount).toBe(1);
    expect(view.seats.map((s) => s.rackCount)).toEqual([4, 2]);
    expect(view).not.toHaveProperty("rack");
  });

  it("each phone sees only its own rack", () => {
    const s = make();
    expect(buildPlayerView(s, viewer("a"), env).rack).toEqual(["r10a", "r11a", "r12a", "b1a"]);
    const b = buildPlayerView(s, viewer("b"), env);
    expect(b.rack).toEqual(["k5a", "k6a"]);
    expect(JSON.stringify(b)).not.toMatch(/r10a|y9a/);
  });

  it("spectators see no rack and cannot act", () => {
    const view = buildPlayerView(make(), viewer("zed"), env);
    expect(view).toMatchObject({ spectator: true, rack: [], myTurn: false, canDraw: false, canConfirm: false });
  });

  it("derives the flags and draft highlights on the server", () => {
    const s = make();
    let v = buildPlayerView(s, viewer("a"), env);
    expect(v).toMatchObject({ myTurn: true, canDraw: true, canUndo: false, canConfirm: false, drawIsPass: false });
    expect(v.confirmBlockReason).toMatch(/pelo menos uma peça/);
    expect(v.turn).toMatchObject({ remainingMs: 80_000, totalMs: 90_000, openingReady: false, tableValid: true });

    const ctx = makeCtx();
    applyInput(s, "a", { type: "move", tileIds: ["r10a"], to: { kind: "new" } }, ctx);
    v = buildPlayerView(s, viewer("a"), env);
    expect(v).toMatchObject({ canDraw: false, canUndo: true, canConfirm: false });
    expect(v.turn).toMatchObject({ tableValid: false, placedTileIds: ["r10a"] });
    expect(v.table.at(-1)).toMatchObject({ valid: false, isNew: true });
    expect(v.table[0]).toMatchObject({ valid: true, kind: "run", isNew: false });
    // the other phone sees the live draft table but keeps its own rack
    expect(buildPlayerView(s, viewer("b"), env).table).toHaveLength(2);

    applyInput(s, "a", { type: "move", tileIds: ["r11a"], to: { kind: "meld", meldId: s.turn!.table[1]!.id } }, ctx);
    applyInput(s, "a", { type: "move", tileIds: ["r12a"], to: { kind: "meld", meldId: s.turn!.table[1]!.id } }, ctx);
    v = buildPlayerView(s, viewer("a"), env);
    expect(v).toMatchObject({ canConfirm: true, confirmBlockReason: null });
    expect(v.turn?.openingReady).toBe(true);
  });

  it("marks the draw button as pass when the pool is empty", () => {
    const s = playing({ racks: { a: ["r1a"], b: ["r2a"] } });
    expect(buildPlayerView(s, viewer("a"), env).drawIsPass).toBe(true);
  });

  it("only the configurer can configure, in setup and round_end", () => {
    const s = make();
    expect(buildPlayerView(s, viewer("a"), env).canConfigure).toBe(false);
    s.phase = "round_end";
    s.turn = null;
    expect(buildPlayerView(s, viewer("a"), env).canConfigure).toBe(true);
    expect(buildPlayerView(s, viewer("b"), env).canConfigure).toBe(false);
  });

  it("shows my drawn tiles to me only", () => {
    const s = make();
    s.lastDrawn.b = ["k6a"];
    expect(buildPlayerView(s, viewer("b"), env).newTileIds).toEqual(["k6a"]);
    expect(buildPlayerView(s, viewer("a"), env).newTileIds).toEqual([]);
  });
});
