import { describe, expect, it } from "vitest";
import {
  canDropOn,
  canPickTile,
  dropAttr,
  orderRack,
  parseDropAttr,
  parseSortMode,
  toDestination,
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
    expect(canDropOn(v, "r1a", { kind: "meld", meldId: "m1" })).toBe(true);
    expect(canDropOn(v, "r1a", { kind: "meld", meldId: "m2" })).toBe(true);
  });

  it("returns to the rack only tiles placed this turn", () => {
    expect(canDropOn(view(), "y8a", { kind: "rack" })).toBe(true);
    expect(canDropOn(view(), "r2a", { kind: "rack" })).toBe(false);
    expect(canDropOn(view(), "r1a", { kind: "rack" })).toBe(false);
  });

  it("does not make a new meld from a lone tile", () => {
    const v = view({ table: [meld("m1", ["r2a"], false)] });
    expect(canDropOn(v, "r2a", { kind: "new" })).toBe(false);
    expect(canDropOn(v, "r1a", { kind: "new" })).toBe(true);
  });

  it("round-trips drop attributes", () => {
    for (const t of [
      { kind: "rack" },
      { kind: "new" },
      { kind: "meld", meldId: "m3" },
      { kind: "meld", meldId: "m3", index: 2 },
    ] as const) {
      expect(parseDropAttr(dropAttr(t))).toEqual(t);
    }
    expect(parseDropAttr("meld:")).toBeNull();
    expect(parseDropAttr("meld:m1:x")).toBeNull();
    expect(parseDropAttr(null)).toBeNull();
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
