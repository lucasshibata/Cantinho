import { describe, expect, it } from "vitest";
import { actionOptions } from "./betting";
import { Table } from "./test-helpers";

const options = (t: Table, id = t.state.turnId as string) => actionOptions(t.state, t.seat(id));

describe("raises", () => {
  it("asks at least the last full raise", () => {
    const t = new Table(["a", "b", "c"]);
    t.start();
    expect(t.state.turnId).toBe("a");
    expect(options(t).raise).toMatchObject({ kind: "raise", min: 20, max: 1000 });
    t.refused("a", { type: "act", seq: t.state.turnSeq, action: { type: "raise", to: 19 } });
    t.act({ type: "raise", to: 30 });
    // 30 was a raise of 20.
    expect(options(t).raise?.min).toBe(50);
    t.act({ type: "raise", to: 100 });
    expect(options(t).raise?.min).toBe(170);
    t.refused("c", { type: "act", seq: t.state.turnSeq, action: { type: "raise", to: 169 } });
    t.refused("c", { type: "act", seq: t.state.turnSeq, action: { type: "raise", to: 1001 } });
    t.act({ type: "raise", to: 170 });
  });

  it("suggests half pot and pot after calling", () => {
    const t = new Table(["a", "b", "c"]);
    t.start();
    // Pot 15, 10 to call: pot raise = 10 + 25, half = 10 + 12.
    expect(options(t).raise).toMatchObject({ halfPot: 22, pot: 35 });
  });

  it("starts each street with a bet of at least the big blind", () => {
    const t = new Table(["a", "b", "c"]);
    t.start();
    t.act({ type: "call" });
    t.act({ type: "call" });
    t.act({ type: "check" });
    t.toTurn();
    expect(t.state.turnId).toBe("b");
    expect(options(t).raise).toMatchObject({ kind: "bet", min: 10 });
    t.refused("b", { type: "act", seq: t.state.turnSeq, action: { type: "raise", to: 9 } });
    t.refused("b", { type: "act", seq: t.state.turnSeq, action: { type: "call" } });
  });

  it("gives the big blind the option", () => {
    const t = new Table(["a", "b", "c"]);
    t.start();
    t.act({ type: "call" });
    t.act({ type: "call" });
    expect(t.state.turnId).toBe("c");
    expect(options(t)).toMatchObject({ canCheck: true, callAmount: 0 });
    expect(options(t).raise).toMatchObject({ kind: "raise", min: 20 });
    t.act({ type: "raise", to: 30 });
    expect(t.state.turnId).toBe("a");
    expect(options(t).raise).not.toBeNull();
  });
});

describe("incomplete all-in", () => {
  it("does not reopen the betting for who already acted", () => {
    const t = new Table(["a", "b", "c"]);
    t.setStack("c", 150);
    t.start();
    t.act({ type: "raise", to: 100 });
    t.act({ type: "call" });
    expect(options(t).raise).toMatchObject({ min: 150, max: 150 });
    t.act({ type: "all_in" });
    expect(t.state.turnId).toBe("a");
    expect(options(t)).toMatchObject({ callAmount: 50, raise: null });
    t.refused("a", { type: "act", seq: t.state.turnSeq, action: { type: "raise", to: 240 } });
    t.refused("a", { type: "act", seq: t.state.turnSeq, action: { type: "all_in" } });
    t.act({ type: "call" });
    expect(options(t).raise).toBeNull();
    t.act({ type: "call" });
    expect(t.state.clock?.kind).toBe("street");
  });

  it("keeps the raise open for who has not acted, over the last full raise", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.setStack("a", 150);
    t.start();
    t.act({ type: "raise", to: 100 });
    t.act({ type: "all_in" });
    expect(t.state.turnId).toBe("b");
    // 150 plus the last full raise (90).
    expect(options(t).raise?.min).toBe(240);
  });

  it("reopens when short all-ins add up to a full raise", () => {
    const t = new Table(["a", "b", "c", "d"]);
    t.setStack("a", 150);
    t.setStack("b", 200);
    t.start();
    expect(t.state.turnId).toBe("d");
    t.act({ type: "raise", to: 100 });
    t.act({ type: "all_in" });
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    expect(t.state.turnId).toBe("d");
    expect(options(t)).toMatchObject({ callAmount: 100 });
    expect(options(t).raise?.min).toBe(290);
  });

  it("treats all_in as a call when the stack does not cover the bet", () => {
    const t = new Table(["a", "b", "c"]);
    t.setStack("a", 60);
    t.setStack("b", 500);
    t.start();
    t.act({ type: "call" });
    t.act({ type: "raise", to: 100 });
    t.act({ type: "fold" });
    expect(options(t)).toMatchObject({ callAmount: 50, callIsAllIn: true, raise: null });
    t.act({ type: "all_in" });
    expect(t.seat("a").stack).toBe(0);
    // Uncovered 40 goes back to b.
    expect(t.eventsOf("refund")).toEqual([{ type: "refund", playerId: "b", amount: 40 }]);
    expect(t.state.runout).toBe(true);
  });
});

describe("short blinds and antes", () => {
  it("still asks the nominal big blind when the big blind is short", () => {
    const t = new Table(["a", "b", "c"]);
    t.setStack("c", 3);
    t.start();
    expect(t.seat("c").bet).toBe(3);
    expect(options(t).callAmount).toBe(10);
    t.act({ type: "call" });
    expect(options(t).callAmount).toBe(5);
    t.act({ type: "call" });
    t.toTurn();
    expect(t.state.street).toBe("flop");
    expect(t.state.seats.reduce((sum, s) => sum + s.total, 0)).toBe(23);
  });

  it("asks nothing from the small blind against a shorter all-in big blind", () => {
    const t = new Table(["a", "b", "c"]);
    t.setStack("c", 3);
    t.start();
    t.act({ type: "fold" });
    t.toTurn();
    expect(t.state.runout).toBe(true);
    expect(t.eventsOf("refund")).toEqual([{ type: "refund", playerId: "b", amount: 2 }]);
  });

  it("runs out at once heads-up with a short big blind, or a short small blind that is called", () => {
    const short = new Table(["a", "b"]);
    short.setStack("b", 3);
    short.start();
    expect(short.eventsOf("runout")).toHaveLength(1);
    expect(short.eventsOf("action")).toEqual([]);
    expect(short.eventsOf("refund")).toEqual([{ type: "refund", playerId: "a", amount: 2 }]);

    const sb = new Table(["a", "b"]);
    sb.setStack("a", 2);
    sb.start();
    // The big blind has nothing to call: its extra 8 goes back.
    expect(sb.eventsOf("runout")).toHaveLength(1);
    expect(sb.eventsOf("action")).toEqual([]);
    expect(sb.eventsOf("refund")).toEqual([{ type: "refund", playerId: "b", amount: 8 }]);
  });

  it("takes antes into the pot, all-in for less included", () => {
    const t = new Table(["a", "b", "c"], { mode: "tournament", smallBlind: 25, ante: true });
    t.setStack("c", 3);
    t.start();
    expect([t.seat("a").total, t.seat("b").total, t.seat("c").total]).toEqual([5, 30, 3]);
    expect([t.seat("a").bet, t.seat("b").bet, t.seat("c").bet]).toEqual([0, 25, 0]);
    expect(options(t).callAmount).toBe(50);
    t.act({ type: "call" });
    t.act({ type: "call" });
    t.toTurn();
    t.rig({ a: "Ks Kh", b: "Qs Qh", c: "As Ah" }, t.state.deck.join(" "));
    t.state.board = ["2c", "7d", "9h"];
    t.state.deck = ["3s", "4d"];
    t.callDown();
    // c only wins 3 from each.
    expect(
      t.state.result?.awards.map((award) => [award.amount, award.winners[0]?.playerId]),
    ).toEqual([
      [9, "c"],
      [104, "a"],
    ]);
  });
});

describe("refusals", () => {
  it("only lets the player on turn act, once per turn", () => {
    const t = new Table(["a", "b", "c"]);
    t.start();
    const seq = t.state.turnSeq;
    expect(t.refused("b", { type: "act", seq, action: { type: "fold" } })).toBe("Não é a sua vez.");
    t.refused("x", { type: "act", seq, action: { type: "fold" } });
    t.refused("a", { type: "act", seq: seq - 1, action: { type: "fold" } });
    t.refused("a", { type: "act", seq, action: { type: "check" } });
    t.ok("a", { type: "act", seq, action: { type: "call" } });
    t.refused("b", { type: "act", seq, action: { type: "call" } });
  });

  it("only lets the leader run the match", () => {
    const t = new Table(["a", "b"]);
    for (const type of ["start", "pause", "end"] as const) t.refused("b", { type });
    t.refused("b", { type: "set_config", config: { ante: true } });
    t.refused("b", { type: "remove", playerId: "a" });
    t.start();
    t.refused("a", { type: "start" });
    t.refused("a", { type: "set_config", config: { ante: true } });
  });

  it("adjusts stacks and blinds that do not fit together", () => {
    const t = new Table(["a", "b"]);
    t.ok("a", { type: "set_config", config: { startingStack: 500 } });
    t.ok("a", { type: "set_config", config: { smallBlind: 50 } });
    expect(t.state.config).toMatchObject({ startingStack: 1000, smallBlind: 50 });
    t.ok("a", { type: "set_config", config: { startingStack: 500 } });
    expect(t.state.config).toMatchObject({ startingStack: 500, smallBlind: 25 });
    t.refused("a", { type: "set_config", config: { startingStack: 500, smallBlind: 50 } });
    expect(t.stacks()).toEqual({ a: 500, b: 500 });
    expect(t.state.totalBought).toBe(1000);
  });
});
