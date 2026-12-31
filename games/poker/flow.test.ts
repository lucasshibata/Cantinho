import { describe, expect, it } from "vitest";
import { AWAY_TURN_MS, PRE_ACTION_MS, STREET_MS } from "./constants";
import { roomScores } from "./scoring";
import { info, Table } from "./test-helpers";
import { buildHostView, buildPlayerView } from "./views";

const view = (t: Table, id: string) => buildPlayerView(t.state, id, t.now, t.players);
const table = (ids = ["a", "b", "c"]) => {
  const t = new Table(ids);
  t.start();
  return t;
};
/** Plays the current hand out and deals the next one. */
const next = (t: Table) => {
  t.foldOut();
  t.nextHand();
};
/** Ends the hand and lets the result expire. */
const finishHand = (t: Table) => {
  t.foldOut();
  t.expire();
};

describe("views between streets", () => {
  it("asks nothing once the bets are collected", () => {
    const t = table();
    t.act({ type: "raise", to: 100 });
    t.act({ type: "call" });
    t.act({ type: "call" });
    expect(t.state.clock?.kind).toBe("street");
    for (const id of ["a", "b", "c"]) expect(view(t, id).me?.toCall).toBe(0);
    expect(view(t, "a").pots).toEqual([{ amount: 300, playerIds: ["a", "b", "c"] }]);
  });
});

describe("turn clock", () => {
  it("folds or checks, and marks who misses two in a row as away", () => {
    const t = table();
    t.expire();
    expect(t.seat("a")).toMatchObject({ folded: true, misses: 1, away: false });
    finishHand(t);
    t.toTurn();
    // Second hand: button b, so a is the big blind and may check.
    t.act({ type: "call" });
    t.act({ type: "call" });
    expect(t.state.turnId).toBe("a");
    t.expire();
    expect(t.seat("a")).toMatchObject({ folded: false, misses: 2, away: true });
    expect(t.eventsOf("action").at(-1)).toMatchObject({
      playerId: "a",
      action: "check",
      timeout: true,
    });
    t.toTurn();
    while (t.state.turnId !== "a") t.act({ type: "check" });
    expect(t.state.clock?.totalMs).toBe(AWAY_TURN_MS);
    t.ok("a", { type: "sit_in" });
    expect(t.seat("a")).toMatchObject({ away: false, misses: 0 });
    expect(t.state.clock?.totalMs).toBe(30_000);
  });

  it("sits out a dropped cash player after one miss, until they come back", () => {
    const t = table();
    t.connect("a", false);
    t.expire();
    expect(t.seat("a").away).toBe(true);
    next(t);
    expect(t.seat("a").cards).toEqual([]);
    expect(buildHostView(t.state, t.now).seats[0]?.status).toBe("sitting_out");
    t.connect("a", true);
    next(t);
    expect(t.seat("a").cards).toHaveLength(2);
  });

  it("keeps dealing a dropped tournament player and restores the clock on return", () => {
    const t = new Table(["a", "b", "c"], { mode: "tournament" });
    t.start();
    t.connect("a", false);
    t.expire();
    finishHand(t);
    t.toTurn();
    while (t.state.turnId !== "a") t.act({ type: "call" });
    expect(t.state.clock?.totalMs).toBe(AWAY_TURN_MS);
    t.connect("a", true);
    expect(t.state.clock?.totalMs).toBe(30_000);
  });

  it("keeps seat, cards and chips through a reconnection", () => {
    const t = table();
    const before = structuredClone(t.seat("b"));
    t.connect("b", false);
    t.connect("b", true);
    expect(t.seat("b")).toEqual(before);
  });
});

describe("pre-actions", () => {
  it("plays shortly after the turn arrives, once, and stays private", () => {
    const t = table();
    t.ok("b", { type: "pre", pre: "check_fold" });
    t.ok("c", { type: "pre", pre: "call_any" });
    expect(view(t, "b").me?.pre).toBe("check_fold");
    expect(JSON.stringify([buildHostView(t.state, t.now), view(t, "a")])).not.toContain(
      "check_fold",
    );
    t.act({ type: "call" });
    expect(t.state.clock?.totalMs).toBe(PRE_ACTION_MS);
    t.expire();
    expect(t.seat("b")).toMatchObject({ folded: true, pre: null, misses: 0 });
    t.expire();
    expect(t.seat("c").lastAction?.type).toBe("check");
  });

  it("calls anything, even all-in", () => {
    const t = table();
    t.setStack("b", t.seat("b").stack - 500);
    t.ok("b", { type: "pre", pre: "call_any" });
    t.act({ type: "all_in" });
    t.expire();
    expect(t.seat("b").stack).toBe(0);
  });

  it("refuses them on turn, but lets them be given up", () => {
    const t = table();
    t.refused("a", { type: "pre", pre: "fold" });
    t.ok("b", { type: "pre", pre: "fold" });
    t.act({ type: "call" });
    t.ok("b", { type: "pre", pre: null });
    expect(t.state.clock?.totalMs).toBe(30_000);
    t.ok("c", { type: "pre", pre: "fold" });
    t.act({ type: "fold" });
    t.expire();
    expect(t.state.phase).toBe("result");
    expect(t.state.seats.every((s) => s.pre === null)).toBe(true);
  });
});

describe("pause", () => {
  it("freezes the time left until the leader and the TV let go", () => {
    const t = table();
    t.now += 10_000;
    t.ok("a", { type: "pause" });
    t.now += 90_000;
    expect(buildHostView(t.state, t.now)).toMatchObject({
      paused: "leader",
      turnRemainingMs: 20_000,
    });
    t.refused("a", { type: "act", seq: t.state.turnSeq, action: { type: "call" } });
    expect(view(t, "a").me?.options).toBeNull();
    t.tv(false);
    expect(buildHostView(t.state, t.now).paused).toBe("tv");
    t.ok("a", { type: "resume" });
    expect(buildHostView(t.state, t.now).paused).toBe("tv");
    t.now += 5_000;
    t.tv(true);
    expect(buildHostView(t.state, t.now)).toMatchObject({ paused: null, turnRemainingMs: 20_000 });
    expect(t.eventsOf("resumed")).toHaveLength(1);
  });

  it("freezes streets and results too", () => {
    const t = table();
    for (const type of ["call", "call", "check"] as const) t.act({ type });
    t.now += 300;
    t.tv(false);
    t.now += 60_000;
    t.tv(true);
    expect(t.state.clock && t.state.clock.endsAt - t.now).toBe(STREET_MS - 300);
    t.foldOut();
    t.ok("a", { type: "pause" });
    expect(() => t.expire()).toThrow();
  });

  it("starts frozen when the TV is already gone", () => {
    const t = new Table(["a", "b"]);
    t.tv(false);
    expect(buildHostView(t.state, t.now).paused).toBeNull();
    t.ok("a", { type: "start" });
    expect(t.state.clock?.left).not.toBeNull();
  });
});

describe("leaving", () => {
  it("passes the turn on when whoever was on it goes", () => {
    const t = table();
    t.leave("a");
    expect(t.state.turnId).toBe("b");
    expect(t.state.chipsOut).toBe(1000);
  });

  it("leaves the bet in the pot when out of turn", () => {
    const t = table();
    t.leave("c");
    expect(t.state.turnId).toBe("a");
    t.act({ type: "fold" });
    expect(t.state.phase).toBe("result");
    expect(t.stacks()).toEqual({ a: 1000, b: 1010 });
  });

  it("gives the pot to the only one left", () => {
    const t = table(["a", "b"]);
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    t.leave("a");
    expect(t.state.phase).toBe("result");
    expect(t.stacks()).toEqual({ b: 2000 });
  });

  it("does not keep waiting for a turn that has nothing left to decide", () => {
    const t = table();
    t.setStack("a", t.seat("a").stack - 995);
    t.act({ type: "all_in" });
    expect(t.state.turnId).toBe("b");
    t.leave("c");
    expect(t.state.turnId).toBeNull();
    expect(t.state.runout).toBe(true);
  });

  it("lets the leader remove, for good", () => {
    const t = table();
    t.refused("a", { type: "remove", playerId: "a" });
    t.refused("a", { type: "remove", playerId: "nobody" });
    t.ok("a", { type: "remove", playerId: "b" });
    expect(view(t, "b")).toMatchObject({ removed: true, me: null });
    t.join("b");
    expect(t.state.seats.map((s) => s.playerId)).toEqual(["a", "c"]);
    t.refused("a", { type: "remove", playerId: "b" });
  });
});

describe("cash: rebuy, breaks and waiting", () => {
  function bustB(): Table {
    const t = table(["a", "b"]);
    t.rig({ a: "As Ah", b: "Ks Kh" }, "2c 7d 9h 3s 4c");
    t.act({ type: "all_in" });
    t.act({ type: "call" });
    t.toResult();
    t.expire();
    return t;
  }

  it("waits for a second player and starts by itself on a rebuy", () => {
    const t = bustB();
    expect(t.state.phase).toBe("waiting");
    expect(buildHostView(t.state, t.now).seats.map((s) => s.status)).toEqual(["waiting", "busted"]);
    t.refused("a", { type: "rebuy" });
    t.ok("b", { type: "rebuy" });
    expect(t.state.phase).toBe("hand");
    expect(t.state.totalBought).toBe(3000);
    expect(t.seat("b").owesBig).toBe(false);
  });

  it("does not charge who joins a waiting table", () => {
    const t = bustB();
    t.join("c");
    expect(t.state.phase).toBe("hand");
    expect([t.seat("a").total, t.seat("c").total].sort((x, y) => x - y)).toEqual([5, 10]);
  });

  it("applies a rebuy asked during a hand when the next one starts", () => {
    const t = table();
    t.act({ type: "call" });
    t.act({ type: "raise", to: 30 });
    t.act({ type: "fold" });
    t.act({ type: "fold" });
    t.ok("a", { type: "rebuy" });
    expect(view(t, "a").me).toMatchObject({ rebuyPending: true, canRebuy: false, stack: 990 });
    t.nextHand();
    expect(t.eventsOf("rebuy")).toEqual([{ type: "rebuy", playerId: "a", amount: 10 }]);
  });

  it("takes a break from the next hand on", () => {
    const t = table();
    t.ok("a", { type: "sit_out" });
    expect(view(t, "a").me?.sitOutNext).toBe(true);
    expect(t.seat("a").cards).toHaveLength(2);
    next(t);
    expect(t.seat("a").cards).toEqual([]);
  });

  it("seats a late player for the next hand, owing a big blind", () => {
    const t = table();
    t.join("d");
    expect(view(t, "d").me).toMatchObject({ status: "waiting", cards: [], stack: 1000 });
    next(t);
    expect(t.seat("d").cards).toHaveLength(2);
    expect(t.seat("d").total).toBe(10);
  });

  it("only watches when the table is full", () => {
    const t = table(["a", "b", "c", "d", "e", "f", "g", "h", "i"]);
    t.join("j");
    expect(view(t, "j").me).toBeNull();
  });
});

describe("ending", () => {
  it("ends after the current hand, and can be given up", () => {
    const t = table();
    t.ok("a", { type: "end" });
    t.ok("a", { type: "end" });
    expect(t.state.ending).toBe(false);
    t.ok("a", { type: "pause" });
    t.ok("a", { type: "end" });
    expect(t.state).toMatchObject({ ending: true, leaderPaused: false });
    finishHand(t);
    expect(t.state.phase).toBe("final");
    expect(t.state.standings).toEqual([
      { playerId: "c", place: 1, chips: 1005, net: 5 },
      { playerId: "a", place: 2, chips: 1000, net: 0 },
      { playerId: "b", place: 3, chips: 995, net: -5 },
    ]);
    expect(roomScores(t.state, ["a", "b", "c", "z"])).toEqual({ a: 6, b: 1, c: 11, z: 0 });
    t.refused("a", { type: "end" });
    t.refused("a", { type: "pause" });
  });

  it("ends at once while waiting, leaving out who left", () => {
    const t = table();
    t.leave("b");
    finishHand(t);
    t.ok("c", { type: "sit_out" });
    t.toTurn();
    finishHand(t);
    expect(t.state.phase).toBe("waiting");
    t.ok("a", { type: "end" });
    expect(t.state.phase).toBe("final");
    expect(t.state.standings?.map((l) => l.playerId).sort()).toEqual(["a", "c"]);
  });

  it("picks the VIP, then anybody connected, as leader", () => {
    const t = new Table(["a", "b"]);
    t.players = [info("a", { isVip: true, connected: false }), info("b")];
    t.ok("b", { type: "start" });
    expect(view(t, "b").isLeader).toBe(true);
    expect(view(t, "a").isLeader).toBe(false);
  });
});
