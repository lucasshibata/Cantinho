import { describe, expect, it } from "vitest";
import { evaluatePlay, validPlays } from "./plays";
import { cards, playingState } from "./test-helpers";

const hand = cards("n5-0", "n5-1", "n7-0", "wild-0", "wild-1", "skip-0", "reverse-0", "n2-0");

function evalAt(current: number, ids: string[], wild?: number, h = hand) {
  const s = playingState(["a", "b"], { a: h });
  if (current > 0) {
    s.climb = [{ playerId: "b", cards: [], wildValue: null, baseValue: current, resultValue: current, doubled: false, opened: false, special: null }];
    s.currentValue = current;
  }
  return evaluatePlay(s, h, ids, wild);
}

describe("evaluatePlay", () => {
  it("opens with any single or equal pair, without doubling", () => {
    const single = evalAt(0, ["n5-0"]);
    expect(single).toMatchObject({ ok: true, resultValue: 5, doubled: false, opened: true });
    expect(evalAt(0, ["n5-0", "n5-1"])).toMatchObject({ ok: true, baseValue: 10, resultValue: 10 });
    expect(evalAt(0, ["n5-0", "n7-0"]).ok).toBe(false);
  });

  it("plays equal or higher and doubles on equal", () => {
    expect(evalAt(5, ["n7-0"])).toMatchObject({ ok: true, resultValue: 7, doubled: false });
    expect(evalAt(5, ["n5-0"])).toMatchObject({ ok: true, resultValue: 10, doubled: true });
    expect(evalAt(8, ["n7-0"]).ok).toBe(false);
  });

  it("plays pairs by their sum and doubles on equal sum", () => {
    expect(evalAt(10, ["n5-0", "n5-1"])).toMatchObject({ ok: true, baseValue: 10, resultValue: 20, doubled: true });
    expect(evalAt(9, ["n5-0", "n5-1"])).toMatchObject({ ok: true, resultValue: 10, doubled: false });
    expect(evalAt(11, ["n5-0", "n5-1"]).ok).toBe(false);
  });

  it("wild alone needs a value in 2..12 and respects the climb", () => {
    expect(evalAt(0, ["wild-0"]).ok).toBe(false);
    expect(evalAt(0, ["wild-0"], 13).ok).toBe(false);
    expect(evalAt(0, ["wild-0"], 1).ok).toBe(false);
    expect(evalAt(0, ["wild-0"], 2.5).ok).toBe(false);
    expect(evalAt(6, ["wild-0"], 5).ok).toBe(false);
    expect(evalAt(6, ["wild-0"], 6)).toMatchObject({ ok: true, resultValue: 12, doubled: true, wildValue: 6 });
    expect(evalAt(6, ["wild-0"], 9)).toMatchObject({ ok: true, resultValue: 9 });
  });

  it("wild with a number copies it (pair); wild with wild takes the chosen value", () => {
    expect(evalAt(10, ["n5-0", "wild-0"])).toMatchObject({ ok: true, baseValue: 10, resultValue: 20, doubled: true, wildValue: 5 });
    expect(evalAt(11, ["n5-0", "wild-0"]).ok).toBe(false);
    expect(evalAt(12, ["wild-0", "wild-1"], 6)).toMatchObject({ ok: true, resultValue: 24, doubled: true });
    expect(evalAt(12, ["wild-0", "wild-1"]).ok).toBe(false);
    expect(evalAt(13, ["wild-0", "wild-1"], 6).ok).toBe(false);
  });

  it("skip and reverse keep the value and cannot pair", () => {
    expect(evalAt(9, ["skip-0"])).toMatchObject({ ok: true, resultValue: 9, special: "skip", doubled: false });
    expect(evalAt(9, ["reverse-0"])).toMatchObject({ ok: true, resultValue: 9, special: "reverse" });
    expect(evalAt(9, ["skip-0", "n7-0"]).ok).toBe(false);
  });

  it("specials cannot open unless the hand is only specials", () => {
    expect(evalAt(0, ["skip-0"]).ok).toBe(false);
    const only = cards("skip-0", "reverse-0");
    expect(evalAt(0, ["skip-0"], undefined, only)).toMatchObject({ ok: true, resultValue: 0, opened: true });
  });

  it("rejects cards not in hand, repeated and too many", () => {
    expect(evalAt(0, ["n9-0"]).ok).toBe(false);
    expect(evalAt(0, ["n5-0", "n5-0"]).ok).toBe(false);
    expect(evalAt(0, ["n5-0", "n5-1", "n7-0"]).ok).toBe(false);
    expect(evalAt(0, []).ok).toBe(false);
  });
});

describe("validPlays", () => {
  it("lists every play with real ids and wild choices", () => {
    const s = playingState(["a", "b"], { a: hand });
    const opts = validPlays(s, "a");
    // opening: no skip/reverse
    expect(opts.some((o) => o.cardIds[0]?.startsWith("skip"))).toBe(false);
    const wildAlone = opts.find((o) => o.cardIds.length === 1 && o.cardIds[0] === "wild-0");
    expect(wildAlone?.wildValues).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(opts.filter((o) => o.cardIds.length === 1 && o.cardIds[0]?.startsWith("n5"))).toHaveLength(2);
    const ww = opts.find((o) => o.cardIds.length === 2 && o.cardIds.every((id) => id.startsWith("wild")));
    expect(ww?.wildValues).toHaveLength(11);
    for (const o of opts) for (const id of o.cardIds) expect(hand.some((c) => c.id === id)).toBe(true);
  });

  it("lists each of the equal cards, alone and in every pair", () => {
    const s = playingState(["a", "b"], { a: cards("n7-0", "n7-1", "n7-2") });
    expect(validPlays(s, "a").map((o) => o.cardIds)).toEqual([
      ["n7-0"], ["n7-1"], ["n7-2"],
      ["n7-0", "n7-1"], ["n7-0", "n7-2"], ["n7-1", "n7-2"],
    ]);
  });

  it("filters wild values by the climb and drops impossible plays", () => {
    const s = playingState(["a", "b"], { a: cards("n3-0", "wild-0", "wild-1", "skip-0") });
    s.climb = [{ playerId: "b", cards: [], wildValue: null, baseValue: 9, resultValue: 9, doubled: false, opened: false, special: null }];
    s.currentValue = 9;
    const opts = validPlays(s, "a");
    expect(opts.find((o) => o.cardIds.length === 1 && o.cardIds[0] === "n3-0")).toBeUndefined();
    expect(opts.find((o) => o.cardIds[0] === "wild-0" && o.cardIds.length === 1)?.wildValues).toEqual([9, 10, 11, 12]);
    expect(opts.find((o) => o.cardIds.length === 2 && o.cardIds[1] === "wild-1")?.wildValues).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
    expect(opts.find((o) => o.cardIds[0] === "skip-0")).toBeDefined();
    expect(opts.find((o) => o.cardIds.includes("n3-0"))).toBeUndefined();
  });
});
