/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known state */
import { describe, expect, it } from "vitest";
import { meld, playing } from "./test-helpers";
import { draftSummary, validateTurn } from "./turn";

const reason = (state: Parameters<typeof validateTurn>[0]) => {
  const check = validateTurn(state);
  return check.ok ? null : check.reason;
};

describe("validateTurn", () => {
  it("rejects an untouched draft", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: [] } });
    expect(reason(s)).toMatch(/pelo menos uma peça/);
  });

  it("opens with any meld of 3 tiles from the rack, however few points (no 30-point minimum)", () => {
    const s = playing({ racks: { a: ["r1a", "r2a", "j1", "b9a"], b: [] } });
    s.turn!.rack = ["b9a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "j1")];
    expect(validateTurn(s)).toMatchObject({ ok: true, opening: true });
  });

  it("refuses an opening without a meld of 3 tiles all from the rack", () => {
    const s = playing({
      racks: { a: ["r4a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
    });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a", "r4a")];
    expect(reason(s)).toBe("Para abrir, baixe pelo menos um conjunto de 3 peças só do seu suporte");
  });

  it("with the opening meld, the table can be rearranged in the same turn", () => {
    const s = playing({
      racks: { a: ["b7a", "y7a", "k7a", "r4a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
    });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a", "r4a"), meld("m2", "b7a", "y7a", "k7a")];
    expect(validateTurn(s)).toMatchObject({ ok: true, opening: true, placed: ["r4a", "b7a", "y7a", "k7a"] });
  });

  it("a meld that mixes table tiles does not count as the opening meld", () => {
    const s = playing({
      racks: { a: ["r5a", "r6a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a", "r4a")],
    });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a"), meld("m2", "r4a", "r5a", "r6a")];
    expect(reason(s)).toMatch(/Para abrir/);
  });

  it("lets an opened player extend a meld of the table", () => {
    const s = playing({
      racks: { a: ["r4a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
      opened: { a: true },
    });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a", "r4a")];
    expect(validateTurn(s)).toMatchObject({ ok: true, opening: false, placed: ["r4a"] });
  });

  it("refuses a lost or invented tile (conservation)", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: [] }, opened: { a: true } });
    s.turn!.rack = [];
    s.turn!.table = [meld("m1", "r10a", "r11a", "r12a")];
    expect(reason(s)).toMatch(/não batem/);
  });

  it("refuses a table tile on the rack", () => {
    const s = playing({
      racks: { a: ["r4a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a")],
      opened: { a: true },
    });
    s.turn!.table = [meld("m1", "r1a", "r2a"), meld("m2", "r4a", "b1a")];
    s.turn!.rack = ["r3a"];
    expect(reason(s)).toMatch(/não voltam para o suporte/);
  });

  it("refuses an invalid meld with its reason", () => {
    const s = playing({ racks: { a: ["r10a", "r11a", "b13a", "b1a"], b: [] }, opened: { a: true } });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r10a", "r11a", "b13a")];
    expect(reason(s)).toMatch(/^Conjunto inválido:/);
  });

  describe("recovered joker", () => {
    const base = () =>
      playing({
        racks: { a: ["r5a", "b7a", "k7a", "b9a"], b: [] },
        table: [meld("m1", "r4a", "j1", "r6a")],
        opened: { a: true },
      });

    it("accepts a swap with the right tile and a new meld with 2 own tiles", () => {
      const s = base();
      s.turn!.rack = ["b9a"];
      s.turn!.table = [meld("m1", "r4a", "r5a", "r6a"), meld("m2", "j1", "b7a", "k7a")];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("accepts taking it without putting any tile in its place", () => {
      const s = playing({
        racks: { a: ["b7a", "k7a", "b9a"], b: [] },
        table: [meld("m1", "r3a", "r4a", "r5a", "j1")],
        opened: { a: true },
      });
      s.turn!.rack = ["b9a"];
      s.turn!.table = [meld("m1", "r3a", "r4a", "r5a"), meld("m2", "j1", "b7a", "k7a")];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("accepts taking it from a group of 4 to fill a run of the rack", () => {
      // 8r 8y 8k J -> 8r 8y 8k + 9r 10r J 12r.
      const s = playing({
        racks: { a: ["r9a", "r10a", "r12a", "b9a"], b: [] },
        table: [meld("m1", "r8a", "y8a", "k8a", "j1")],
        opened: { a: true },
      });
      s.turn!.rack = ["b9a"];
      s.turn!.table = [meld("m1", "r8a", "y8a", "k8a"), meld("m2", "r9a", "r10a", "j1", "r12a")];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("refuses to leave an invalid meld behind", () => {
      const s = base();
      s.turn!.rack = ["r5a", "b9a"];
      s.turn!.table = [meld("m1", "r4a", "r6a"), meld("m2", "j1", "b7a", "k7a")];
      expect(reason(s)).toMatch(/^Conjunto inválido:/);
    });

    it("accepts a substitute taken from another meld on the table", () => {
      // 11k J 13k + 12r 12b 12y 12k: 12k replaces the joker, which goes to 9b J 11b.
      const s = playing({
        racks: { a: ["b9a", "b11a", "r1a"], b: [] },
        table: [meld("m1", "k11a", "j1", "k13a"), meld("m2", "r12a", "b12a", "y12a", "k12a")],
        opened: { a: true },
      });
      s.turn!.rack = ["r1a"];
      s.turn!.table = [
        meld("m1", "k11a", "k12a", "k13a"),
        meld("m2", "r12a", "b12a", "y12a"),
        meld("m3", "b9a", "j1", "b11a"),
      ];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("lets the joker go to any valid meld, even with no tile of the rack", () => {
      const s = playing({
        racks: { a: ["r5a", "b9a"], b: [] },
        table: [meld("m1", "r4a", "j1", "r6a"), meld("m2", "k7a", "y7a", "r7a")],
        opened: { a: true },
      });
      s.turn!.rack = ["b9a"];
      s.turn!.table = [meld("m1", "r4a", "r5a", "r6a"), meld("m2", "k7a", "y7a", "r7a", "j1")];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("accepts a joker freed by a rack tile and reused with a tile moved from the table", () => {
      // 5b 6b J 8b 9b + 6r..12r: 7b (rack) frees the joker, which goes to 12r (table) 12b (rack) J.
      const s = playing({
        racks: { a: ["b7a", "b12a", "k1a"], b: [] },
        table: [
          meld("m1", "b5a", "b6a", "j1", "b8a", "b9a"),
          meld("m2", "r6a", "r7a", "r8a", "r9a", "r10a", "r11a", "r12a"),
        ],
        opened: { a: true },
      });
      s.turn!.rack = ["k1a"];
      s.turn!.table = [
        meld("m1", "b5a", "b6a", "b7a", "b8a", "b9a"),
        meld("m2", "r6a", "r7a", "r8a", "r9a", "r10a", "r11a"),
        meld("m3", "r12a", "b12a", "j1"),
      ];
      expect(validateTurn(s).ok).toBe(true);
    });

    it("refuses to recover it before opening", () => {
      const s = playing({
        racks: { a: ["r5a", "b7a", "k7a"], b: [] },
        table: [meld("m1", "r4a", "j1", "r6a")],
      });
      s.turn!.rack = [];
      s.turn!.table = [meld("m1", "r4a", "r5a", "r6a"), meld("m2", "j1", "b7a", "k7a")];
      expect(validateTurn(s).ok).toBe(false);
    });

    it("lets a joker stay in place while the meld grows", () => {
      const s = playing({
        racks: { a: ["r7a", "b9a"], b: [] },
        table: [meld("m1", "r4a", "j1", "r6a")],
        opened: { a: true },
      });
      s.turn!.rack = ["b9a"];
      s.turn!.table = [meld("m1", "r4a", "j1", "r6a", "r7a")];
      expect(validateTurn(s).ok).toBe(true);
    });
  });
});

describe("draftSummary", () => {
  it("reports placed tiles, moved table tiles and whether the opening meld is there", () => {
    const s = playing({
      racks: { a: ["r10a", "r11a", "r12a", "b1a"], b: [] },
      table: [meld("m1", "r1a", "r2a", "r3a", "r4a")],
    });
    expect(draftSummary(s)).toEqual({ placedTileIds: [], movedTileIds: [], openingReady: false });
    s.turn!.rack = ["b1a"];
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a", "r4a"), meld("m2", "r10a", "r11a", "r12a")];
    expect(draftSummary(s)).toEqual({
      placedTileIds: ["r10a", "r11a", "r12a"],
      movedTileIds: [],
      openingReady: true,
    });
    s.turn!.table = [meld("m1", "r1a", "r2a", "r3a"), meld("m2", "r4a")];
    expect(draftSummary(s).movedTileIds).toEqual(["r4a"]); // the ones that stayed are not marked
  });

  it("has no opening flag after opening", () => {
    const s = playing({ racks: { a: ["b1a"], b: [] }, opened: { a: true } });
    expect(draftSummary(s).openingReady).toBeNull();
  });
});
