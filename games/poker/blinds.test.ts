import { describe, expect, it } from "vitest";
import { Table } from "./test-helpers";

function next(t: Table): void {
  t.foldOut();
  t.nextHand();
}

describe("button and blinds", () => {
  it("rotates", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start();
    expect(t.positions()).toEqual([0, 1, 2]);
    expect(t.state.turnId).toBe("d");
    next(t);
    expect(t.positions()).toEqual([1, 2, 3]);
    next(t);
    expect(t.positions()).toEqual([2, 3, 0]);
  });

  it("is dead on the small blind, then on the button, when the big blind leaves", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start();
    t.foldOut();
    t.leave("c");
    t.nextHand();
    expect(t.positions()).toEqual([1, null, 3]);
    expect(t.state.seats.map((s) => s.bet)).toEqual([0, 0, 10]);
    next(t);
    // The button sits on the empty seat.
    expect(t.positions()).toEqual([2, 3, 0]);
  });

  it("leaves the button on an empty seat when the small blind leaves", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start();
    t.foldOut();
    t.leave("b");
    t.nextHand();
    expect(t.positions()).toEqual([1, 2, 3]);
    // Postflop the first live seat after the empty button acts first.
    t.act({ type: "call" });
    t.act({ type: "call" });
    t.act({ type: "check" });
    t.toTurn();
    expect(t.state.turnId).toBe("c");
  });
});

describe("heads-up", () => {
  it("has the button post the small blind, act first before the flop and last after it", () => {
    const t = new Table(["a", "b"]);
    t.start();
    expect(t.positions()).toEqual([0, 0, 1]);
    expect([t.seat("a").bet, t.seat("b").bet]).toEqual([5, 10]);
    expect(t.state.turnId).toBe("a");
    t.act({ type: "call" });
    expect(t.state.turnId).toBe("b");
    t.act({ type: "check" });
    for (const street of ["flop", "turn", "river"]) {
      t.toTurn();
      expect([t.state.street, t.state.turnId]).toEqual([street, "b"]);
      t.act({ type: "check" });
      expect(t.state.turnId).toBe("a");
      t.act({ type: "check" });
    }
    t.toResult();
    t.nextHand();
    expect(t.positions()).toEqual([1, 1, 0]);
  });

  it("moves from three to two without charging the big blind twice", () => {
    const leavesButton = new Table(["a", "b", "c"]);
    leavesButton.start();
    leavesButton.foldOut();
    leavesButton.leave("a");
    leavesButton.nextHand();
    expect(leavesButton.positions()).toEqual([2, 2, 1]);

    const leavesBig = new Table(["a", "b", "c"]);
    leavesBig.start();
    leavesBig.foldOut();
    leavesBig.leave("c");
    leavesBig.nextHand();
    expect(leavesBig.positions()).toEqual([1, 1, 0]);
  });

  it("moves from two to three", () => {
    const t = new Table(["a", "b"]);
    t.start();
    t.join("c");
    next(t);
    expect(t.positions()).toEqual([0, 1, 2]);
    expect(t.seat("c").bet).toBe(10);
    expect(t.eventsOf("action").some((e) => e.action === "post")).toBe(false);
  });

  it("moves the button when the old one would land on the big blind", () => {
    const t = new Table(["a", "b"]);
    t.start(1);
    t.join("c");
    next(t);
    expect(t.positions()).toEqual([2, 0, 1]);
    // The newcomer is not on the big blind: posts a live one.
    expect([t.seat("c").bet, t.seat("c").stack]).toEqual([10, 990]);
  });
});

describe("missed blinds (cash)", () => {
  it("charges a live big blind on return", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start();
    t.ok("d", { type: "sit_out" });
    next(t);
    expect(t.positions()).toEqual([1, 2, 0]);
    expect(t.seat("d")).toMatchObject({ owesBig: true, owesSmall: false, cards: [] });
    t.ok("d", { type: "sit_in" });
    next(t);
    expect(t.positions()).toEqual([2, 0, 1]);
    expect(t.seat("d")).toMatchObject({ bet: 10, stack: 990, owesBig: false });
    expect(t.state.dead).toBe(0);
  });

  it("charges only the normal blind when the player comes back as big blind", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start();
    t.ok("d", { type: "sit_out" });
    next(t);
    next(t);
    next(t);
    t.ok("d", { type: "sit_in" });
    next(t);
    expect(t.positions()[2]).toBe(3);
    expect(t.seat("d")).toMatchObject({ bet: 10, total: 10, owesBig: false });
  });

  it("charges the small blind as dead money", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start(1);
    expect(t.positions()).toEqual([1, 2, 3]);
    t.ok("d", { type: "sit_out" });
    next(t);
    expect(t.positions()).toEqual([2, null, 0]);
    expect(t.seat("d")).toMatchObject({ owesBig: false, owesSmall: true });
    t.ok("d", { type: "sit_in" });
    // It won the first pot (nobody called its big blind) and now pays 5 as dead money.
    expect(t.seat("d").stack).toBe(1005);
    next(t);
    expect(t.seat("d")).toMatchObject({ bet: 0, total: 0, stack: 1000 });
    expect(t.state.dead).toBe(5);
  });

  it("charges both, and the dead small blind goes to the main pot", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.start(1);
    t.ok("d", { type: "sit_out" });
    next(t);
    next(t);
    next(t);
    next(t);
    // The big blind went past seat 3 again: both are owed.
    expect(t.seat("d")).toMatchObject({ owesBig: true, owesSmall: true });
    t.ok("d", { type: "sit_in" });
    next(t);
    expect(t.positions()[2]).toBe(1);
    expect(t.seat("d")).toMatchObject({ bet: 10, stack: 1005 - 15 });
    expect(t.state.dead).toBe(5);
    const before = t.eventsOf("refund").length;
    t.callDown();
    expect(t.state.result?.awards.reduce((sum, award) => sum + award.amount, 0)).toBe(45);
    expect(t.eventsOf("refund")).toHaveLength(before);
  });
});
