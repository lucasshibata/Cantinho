import { describe, expect, it } from "vitest";
import {
  canDropOn,
  canPickTile,
  extendSelection,
  orderRack,
  parseSortMode,
  splitOf,
  toDestination,
  toggleTile,
  type DraftView,
} from "./controller-select";
import type { MeldView } from "./types";

function meld(id: string, tiles: string[], isNew: boolean): MeldView {
  return { id, tiles, valid: true, kind: "run", reason: null, isNew };
}

function view(partial: Partial<DraftView> = {}): DraftView {
  return {
    myTurn: true,
    opened: true,
    rack: ["r1a", "b5a"],
    table: [meld("m1", ["r2a", "r3a", "r4a"], false), meld("m2", ["y7a", "y8a"], true)],
    turn: {
      playerId: "p-1",
      seq: 1,
      remainingMs: null,
      totalMs: null,
      tableValid: true,
      placedTileIds: ["y8a"],
      movedTileIds: [],
      openingReady: null,
    },
    ...partial,
  };
}

describe("controller-select", () => {
  it("only picks tiles on my turn", () => {
    expect(canPickTile(view(), "r1a")).toBe(true);
    expect(canPickTile(view({ myTurn: false }), "r1a")).toBe(false);
    expect(canPickTile(view(), "k9a")).toBe(false);
  });

  it("lets the whole table be moved even before the opening", () => {
    const v = view({ opened: false });
    expect(canPickTile(v, "r2a")).toBe(true);
    expect(canDropOn(v, ["r1a"], { kind: "meld", meldId: "m1" })).toBe(true);
    expect(canDropOn(v, ["r1a"], { kind: "meld", meldId: "m2" })).toBe(true);
  });

  it("returns to the rack only tiles placed this turn", () => {
    expect(canDropOn(view(), ["y8a"], { kind: "rack" })).toBe(true);
    expect(canDropOn(view(), ["r2a"], { kind: "rack" })).toBe(false);
    expect(canDropOn(view(), ["r1a"], { kind: "rack" })).toBe(false);
  });

  it("does not make a new meld from a lone tile", () => {
    const v = view({ table: [meld("m1", ["r2a"], false)] });
    expect(canDropOn(v, ["r2a"], { kind: "new" })).toBe(false);
    expect(canDropOn(v, ["r1a"], { kind: "new" })).toBe(true);
  });

  it("selects several tiles: the rack and one meld; the other melds are targets", () => {
    const v = view();
    let sel = toggleTile(v, [], "r4a");
    sel = toggleTile(v, sel, "b5a");
    sel = toggleTile(v, sel, "r3a");
    expect(sel).toEqual(["r3a", "r4a", "b5a"]);
    expect(canPickTile(v, "y7a", sel)).toBe(false);
    expect(toggleTile(v, sel, "y7a")).toEqual(sel);
    expect(canDropOn(v, sel, { kind: "meld", meldId: "m2" })).toBe(true);
    expect(canDropOn(v, sel, { kind: "meld", meldId: "m1" })).toBe(false);
    expect(canDropOn(v, ["y7a", "y8a"], { kind: "rack" })).toBe(false); // y7a was on the table
    expect(toggleTile(v, sel, "b5a")).toEqual(["r3a", "r4a"]);
  });

  it("extends the selection to the ends of the meld and finds where to split", () => {
    const run = ["r3a", "r4a", "r5a", "r6a", "r7a"];
    const v = view({ table: [meld("m1", run, false)] });
    expect(extendSelection(v, ["r5a"], "end")).toEqual(["r5a", "r6a", "r7a"]);
    expect(extendSelection(v, ["r5a"], "start")).toEqual(["r3a", "r4a", "r5a"]);
    expect(splitOf(v, ["r6a"])).toEqual({ meldId: "m1", index: 3, tileIds: ["r6a", "r7a"] });
    expect(splitOf(v, ["r3a", "r4a"])).toEqual({ meldId: "m1", index: 2, tileIds: ["r5a", "r6a", "r7a"] });
    expect(splitOf(v, run)).toBeNull();
    expect(splitOf(v, ["b5a"])).toBeNull();
    expect(canDropOn(v, run, { kind: "new" })).toBe(false);
  });

  it("builds the destination", () => {
    expect(toDestination({ kind: "meld", meldId: "m1", index: 0 })).toEqual({ kind: "meld", meldId: "m1", index: 0 });
    expect(toDestination({ kind: "meld", meldId: "m1" })).toEqual({ kind: "meld", meldId: "m1" });
  });

  it("orders the rack", () => {
    expect(orderRack(["b1a", "r9a", "r2a"], "color")).toEqual(["r2a", "r9a", "b1a"]);
    expect(orderRack(["b1a", "r9a", "r2a"], "number")[0]).toBe("b1a");
    expect(parseSortMode("number")).toBe("number");
    expect(parseSortMode("x")).toBe("color");
  });
});
