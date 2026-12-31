import { describe, expect, it } from "vitest";
import { RUNOUT_MS } from "./constants";
import { Table } from "./test-helpers";
import { buildHostView } from "./views";

const BOARD = "7c 8d 9h Js 4s";

function threeWay(hands: Record<string, string>, board = BOARD): Table {
  const t = new Table(["a", "b", "c"]);
  t.start();
  t.rig(hands, board);
  return t;
}

const revealed = (t: Table) => t.state.result?.reveals.map((r) => r.playerId);

describe("showdown", () => {
  it("shows first the player left of the button, then only who beats or ties", () => {
    const t = threeWay({ a: "2c 3d", b: "As Ah", c: "Ks Kh" });
    t.callDown();
    expect(revealed(t)).toEqual(["b"]);
    expect(t.state.result?.muckedIds).toEqual(["a", "c"]);
    expect(t.state.result?.reveals[0]?.handName).toBe("Par de ases");
    expect(buildHostView(t.state, t.now).seats.map((s) => s.cards)).toEqual([
      null,
      ["As", "Ah"],
      null,
    ]);
  });

  it("shows a later hand that is better", () => {
    const t = threeWay({ a: "As Ah", b: "Ks Kh", c: "Qs Qh" });
    t.callDown();
    expect(revealed(t)).toEqual(["b", "a"]);
    expect(t.state.result?.muckedIds).toEqual(["c"]);
  });

  it("starts with the last aggressor of the river", () => {
    const t = threeWay({ a: "2c 3d", b: "Ks Kh", c: "As Ah" });
    for (const type of ["call", "call", "check"] as const) t.act({ type });
    for (let i = 0; i < 2; i++) {
      t.toTurn();
      for (let n = 0; n < 3; n++) t.act({ type: "check" });
    }
    t.toTurn();
    t.act({ type: "check" });
    t.act({ type: "raise", to: 20 });
    t.act({ type: "call" });
    t.act({ type: "call" });
    t.toResult();
    expect(revealed(t)).toEqual(["c"]);
    expect(t.state.result?.muckedIds).toEqual(["a", "b"]);
  });

  it("lets a mucked or folded hand be shown once, during the result only", () => {
    const t = threeWay({ a: "2c 3d", b: "As Ah", c: "Ks Kh" });
    t.refused("c", { type: "show" });
    t.callDown();
    t.refused("b", { type: "show" });
    t.ok("c", { type: "show" });
    t.refused("c", { type: "show" });
    expect(revealed(t)).toEqual(["b", "c"]);
    expect(t.state.result?.muckedIds).toEqual(["a"]);
    expect(t.state.result?.reveals[1]).toMatchObject({
      handName: "Par de reis",
      cards: ["Ks", "Kh"],
    });
    t.nextHand();
    t.refused("a", { type: "show" });
  });

  it("gives the pot to the last one standing without showing anything", () => {
    const t = threeWay({ a: "2c 3d", b: "As Ah", c: "Ks Kh" });
    t.act({ type: "fold" });
    t.act({ type: "fold" });
    expect(t.state.phase).toBe("result");
    expect(t.state.result).toMatchObject({ uncontested: true, reveals: [], muckedIds: [] });
    expect(t.state.result?.awards).toEqual([
      { pot: 0, amount: 10, winners: [{ playerId: "c", amount: 10 }] },
    ]);
    // The big blind nobody matched came back.
    expect(t.eventsOf("refund")).toEqual([{ type: "refund", playerId: "c", amount: 5 }]);
    expect(t.stacks()).toEqual({ a: 1000, b: 995, c: 1005 });
    t.ok("c", { type: "show" });
    t.ok("a", { type: "show" });
    expect(t.state.result?.reveals.map((r) => [r.playerId, r.handName, r.best])).toEqual([
      ["c", null, []],
      ["a", null, []],
    ]);
  });
});

describe("pots at the showdown", () => {
  it("pays main and side pots with several all-ins and returns the uncovered part", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.setStack("a", 100);
    t.setStack("b", 300);
    t.setStack("c", 600);
    t.start();
    t.rig({ a: "As Ah", b: "Ks Kh", c: "Qs Qh", d: "Js Jh" }, "2c 7d 9h 3s 4c");
    for (let i = 0; i < 4; i++) t.act({ type: "all_in" });
    expect(t.eventsOf("refund")).toEqual([{ type: "refund", playerId: "d", amount: 400 }]);
    t.toResult();
    expect(t.state.result?.awards).toEqual([
      { pot: 0, amount: 400, winners: [{ playerId: "a", amount: 400 }] },
      { pot: 1, amount: 600, winners: [{ playerId: "b", amount: 600 }] },
      { pot: 2, amount: 600, winners: [{ playerId: "c", amount: 600 }] },
    ]);
    expect(t.stacks()).toEqual({ a: 400, b: 600, c: 600, d: 400 });
    // All-in runout: everybody shows.
    expect(revealed(t)).toEqual(["b", "c", "d", "a"]);
  });

  it("splits with the odd chip to the first winner left of the button", () => {
    const t = threeWay({ a: "2c 3d", b: "5c 6d", c: "2h 3s" }, "As Ks Qd Jh Tc");
    t.act({ type: "call" });
    t.act({ type: "fold" });
    t.callDown();
    // 25 in the pot; the folded seat 1 is left of the button, so seat 2 gets the odd chip.
    expect(t.state.result?.awards[0]?.winners).toEqual([
      { playerId: "c", amount: 13 },
      { playerId: "a", amount: 12 },
    ]);
  });
});

describe("runout", () => {
  it("opens the hands and deals one street at a time", () => {
    const t = new Table(["a", "b"]);
    t.start();
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    expect(t.eventsOf("runout")).toHaveLength(1);
    expect(buildHostView(t.state, t.now).seats.every((s) => s.cards?.length === 2)).toBe(true);
    for (const length of [0, 3, 4, 5]) {
      expect([t.state.board.length, t.state.turnId, t.state.clock?.totalMs]).toEqual([
        length,
        null,
        RUNOUT_MS,
      ]);
      t.expire();
    }
    expect(t.state.phase).toBe("result");
    expect(t.state.result?.reveals).toHaveLength(2);
  });

  it("also opens everything when the all-in happens on the river", () => {
    const t = new Table(["a", "b"]);
    t.start();
    t.act({ type: "call" });
    t.act({ type: "check" });
    for (let i = 0; i < 2; i++) {
      t.toTurn();
      t.act({ type: "check" });
      t.act({ type: "check" });
    }
    t.toTurn();
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    expect(t.state.runout).toBe(true);
    t.toResult();
    expect(t.state.result?.reveals).toHaveLength(2);
  });
});
