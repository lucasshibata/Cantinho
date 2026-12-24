/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { bundle, total } from "./bundle";
import * as config from "./constants";
import { ISLES, SECTORS, edgesOf, getIsle, type Sector } from "./map";
import { placementOptions, prestigeOf } from "./network";
import {
  applyInput,
  computeRanking,
  drawIsles,
  handleTimeout,
  parseInput,
  removeSeat,
  settle,
} from "./rules";
import { match, type Match } from "./test-helpers";
import { RESOURCES, type Command } from "./types";

/** Puts buildings on chosen isles and goes to a wind with the given cards. */
function windWith(m: Match, strong: Sector, breeze: Sector, rest: Sector[] = [0, 1, 2, 3]) {
  m.until("planning");
  m.state.plans = {};
  // Deck is drawn from the end.
  m.state.windDeck = [...rest, breeze, strong];
  for (const id of m.state.seatIds) m.give(id, {});
  m.until("wind");
}

describe("setup", () => {
  it("draws 5 isles of each resource and 4 of amber, never repeated in a sector", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const isles = drawIsles(seededRandom(seed));
      const count = (r: string) => Object.values(isles).filter((x) => x === r).length;
      expect(RESOURCES.map(count)).toEqual([5, 5, 5, 5, 4]);
      for (const sector of SECTORS) {
        const here = ISLES.filter((i) => i.sector === sector).map((i) => isles[i.id]);
        expect(new Set(here).size).toBe(3);
      }
    }
  });

  it("falls back to a valid draw when chance never helps", () => {
    const isles = drawIsles(() => 0.999999);
    for (const sector of SECTORS) {
      expect(new Set(ISLES.filter((i) => i.sector === sector).map((i) => isles[i.id])).size).toBe(
        3,
      );
    }
  });

  it("places in snake order, then pays one resource per workshop", () => {
    const m = match(3);
    m.until("placement");
    const [a, b, c] = m.state.initiative;
    expect(m.state.placementQueue).toEqual([a, b, c, c, b, a]);
    m.until("wind");
    expect(m.state.buildings).toHaveLength(6);
    expect(m.state.bridges).toHaveLength(6);
    for (const id of m.state.seatIds) {
      const gained = total(m.state.gains[id]!);
      expect(total(m.state.hands[id]!)).toBe(2 + gained);
      expect(prestigeOf(m.state, id)).toBeGreaterThanOrEqual(2);
    }
  });

  it("refuses a placement out of turn or on a taken spot", () => {
    const m = match(3);
    m.until("placement");
    const [first, second] = m.state.initiative as [string, string];
    const spot = placementOptions(m.state, first)[0]!;
    const command: Command = { type: "place", nodeId: spot.nodeId, edgeId: spot.edgeIds[0]! };
    expect(m.send(second, command).ok).toBe(false);
    expect(m.send(first, command).ok).toBe(true);
    // Same isle is free for another guild, but not the same edge twice by the same one.
    expect(m.send(second, command).ok).toBe(true);
    expect(m.state.buildings).toHaveLength(2);
    expect(m.send(m.state.placementQueue[0]!, command).ok).toBe(false);
  });

  it("gives the Bazar prestige for the first bridge that reaches it", () => {
    const m = match(3);
    m.until("placement");
    const first = m.state.initiative[0]!;
    const inner = "i0-0";
    const edge = edgesOf(inner).find((e) => e.a === "bazaar")!;
    expect(m.send(first, { type: "place", nodeId: inner, edgeId: edge.id }).ok).toBe(true);
    expect(prestigeOf(m.state, first)).toBe(2);
    expect(m.state.bazaarLinked).toEqual([first]);
  });
});

describe("wind", () => {
  it("gives 2 per workshop in the strong sector, 1 in the breeze, and doubles ateliers", () => {
    const m = match(3);
    windWith(m, 0, 4);
    m.state.buildings = [
      { nodeId: "i0-0", playerId: "p0", kind: "workshop" },
      { nodeId: "i1-4", playerId: "p0", kind: "atelier" },
      { nodeId: "i1-0", playerId: "p1", kind: "atelier" },
      { nodeId: "i2-4", playerId: "p1", kind: "workshop" },
    ];
    m.until("round_end");
    m.state.windDeck = [1, 2, 4, 0];
    for (const id of m.state.seatIds) m.give(id, {});
    m.until("wind");
    expect(m.state.wind).toEqual({ strong: 0, breeze: 4 });
    const s = config.STRONG_YIELD;
    const b = config.BREEZE_YIELD;
    const units = m.state.production.map((p) => p.amount).sort((x, y) => x - y);
    expect(units).toEqual([s, 2 * b, 2 * s, b].sort((x, y) => x - y));
    expect(total(m.state.hands.p0!)).toBe(config.STRONG_YIELD + 2 * config.BREEZE_YIELD);
    expect(total(m.state.hands.p1!)).toBe(2 * config.STRONG_YIELD + config.BREEZE_YIELD);
    expect(m.state.mustChoose).toEqual(["p2"]);
  });

  it("never draws the same sector twice", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const m = match(3, seed);
      m.until("planning");
      m.state.windDeck = [1, 2, 3, 5, 5];
      m.until("wind");
      expect(m.state.wind!.strong).toBe(5);
      expect(m.state.wind!.breeze).not.toBe(5);
      expect(m.state.windDeck).toContain(5);
    }
  });

  it("reshuffles all 16 cards when fewer than 4 are left", () => {
    const m = match(3);
    m.until("planning");
    m.state.windDiscard = [...m.state.windDeck.splice(3), ...m.state.windDiscard];
    const cards = m.state.windDeck.length + m.state.windDiscard.length;
    m.until("wind");
    expect(m.state.windDeck.length).toBe(cards - 2);
  });

  it("lets whoever got nothing pick, and fills in for the slow ones", () => {
    const m = match(3);
    windWith(m, 0, 4);
    m.until("round_end");
    m.state.buildings = [];
    m.state.windDeck = [1, 2, 4, 0];
    for (const id of m.state.seatIds) m.give(id, {});
    m.until("wind");
    expect(m.state.mustChoose).toHaveLength(3);
    for (let i = 0; i < config.CONSOLATION_PICKS; i++) {
      expect(m.send("p0", { type: "choose_resource", resource: "amber" }).ok).toBe(true);
    }
    expect(m.send("p0", { type: "choose_resource", resource: "amber" }).ok).toBe(false);
    m.until("fair");
    expect(m.state.hands.p0!.amber).toBe(config.CONSOLATION_PICKS);
    expect(total(m.state.hands.p1!)).toBe(config.CONSOLATION_PICKS);
  });

  it("shortens the phase once everyone here picked, never below the animation", () => {
    const m = match(3);
    m.until("planning");
    m.state.buildings = [];
    m.until("wind");
    m.offline.add("p2");
    for (const id of ["p0", "p1"]) {
      for (let i = 0; i < config.CONSOLATION_PICKS; i++)
        m.send(id, { type: "choose_resource", resource: "glass" });
    }
    expect(m.state.phase).toBe("wind");
    expect(m.state.deadlineAt).toBe(m.ctx.now + config.WIND_MS);
  });

  it("produces nothing in the storm sector, not even with the Cata-vento", () => {
    const m = match(3);
    m.until("planning");
    m.state.buildings = [{ nodeId: "i0-0", playerId: "p0", kind: "workshop" }];
    m.state.storm = { sector: 0, untilRound: m.state.round + 2 };
    m.state.windDeck = [1, 2, 4, 0];
    m.give("p0", {});
    m.until("wind");
    expect(m.state.production).toEqual([]);
    expect(m.state.mustChoose).toContain("p0");
    m.until("fair");
    m.state.inventions.p0 = [{ id: "vane-1", kind: "vane" }];
    expect(m.send("p0", { type: "play_invention", cardId: "vane-1", sector: 0 }).ok).toBe(false);
  });
});

describe("storm vote", () => {
  const toVote = (seed = 1) => {
    const m = match(3, seed);
    m.until("storm_vote");
    return m;
  };

  it("happens after round 3 and the most voted sector wins", () => {
    const m = toVote();
    expect(m.state.round).toBe(3);
    m.send("p0", { type: "vote", sector: 2 });
    m.send("p1", { type: "vote", sector: 5 });
    m.send("p1", { type: "vote", sector: 2 });
    m.send("p2", { type: "vote", sector: 7 });
    expect(m.state.phase).toBe("storm_result");
    expect(m.state.storm).toEqual({ sector: 2, untilRound: 5 });
  });

  it("draws among the tied sectors, or among all without votes", () => {
    const tied = new Set<number>();
    const empty = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const m = toVote(seed);
      m.send("p0", { type: "vote", sector: 1 });
      m.send("p1", { type: "vote", sector: 6 });
      m.until("storm_result");
      tied.add(m.state.storm!.sector);
      const n = toVote(seed);
      n.until("storm_result");
      empty.add(n.state.storm!.sector);
    }
    expect([...tied].sort()).toEqual([1, 6]);
    expect(empty.size).toBeGreaterThan(5);
  });

  it("lasts two rounds", () => {
    const m = toVote();
    m.send("p0", { type: "vote", sector: 3 });
    m.until("wind");
    expect(m.state.storm).not.toBeNull();
    m.until("round_end");
    m.until("wind");
    expect(m.state.round).toBe(5);
    expect(m.state.storm).not.toBeNull();
    m.until("round_end");
    m.until("wind");
    expect(m.state.storm).toBeNull();
  });
});

describe("end of the match", () => {
  it("breaks ties by orders, then resources, and shares a full tie", () => {
    const m = match(4);
    m.state.orderPrestige = { p0: 5, p1: 5, p2: 5, p3: 5 };
    m.state.ordersDelivered = { p0: 2, p1: 3, p2: 2, p3: 2 };
    m.give("p0", { cloth: 4 });
    m.give("p2", { cloth: 1 });
    m.give("p3", { glass: 4 });
    expect(computeRanking(m.state).map((r) => [r.playerId, r.place, r.winner])).toEqual([
      ["p1", 1, true],
      ["p0", 2, false],
      ["p3", 2, false],
      ["p2", 4, false],
    ]);
    m.state.ordersDelivered.p1 = 2;
    m.give("p1", { cloth: 4 });
    expect(
      computeRanking(m.state)
        .filter((r) => r.winner)
        .map((r) => r.playerId),
    ).toEqual(["p0", "p1", "p3"]);
  });

  it("ends at the close of the round where someone reaches the target", () => {
    const m = match(3);
    m.until("planning");
    m.state.orderPrestige.p1 = config.TARGET_PRESTIGE;
    m.until("round_end");
    m.until("final");
    expect(m.state.ranking![0]).toMatchObject({ playerId: "p1", winner: true });
  });

  it("ends after the last round", () => {
    const m = match(3);
    m.until("final");
    expect(m.state.round).toBeLessThanOrEqual(config.MAX_ROUNDS);
  });
});

describe("absent players", () => {
  it("does not wait for someone disconnected and never plays for them", () => {
    const m = match(3);
    m.until("planning");
    m.offline.add("p2");
    m.send("p0", { type: "ready", value: true });
    m.send("p1", { type: "ready", value: true });
    expect(m.state.phase).toBe("resolution");
    expect(m.state.resolved.filter((r) => r.playerId === "p2")).toEqual([]);
  });

  it("places for the absent one when the clock ends", () => {
    const m = match(3);
    m.until("placement");
    const first = m.state.placementQueue[0]!;
    m.offline.add(first);
    handleTimeout(m.state, m.ctx);
    expect(m.state.buildings.filter((b) => b.playerId === first)).toHaveLength(1);
  });

  it("does nothing while nobody is connected", () => {
    const m = match(3);
    m.ctx.paused = true;
    for (const id of m.state.seatIds) m.offline.add(id);
    settle(m.state, m.ctx);
    expect(m.state.phase).toBe("intro");
  });

  it("removes a seat: buildings stay, offers go, the turn moves on", () => {
    const m = match(3);
    m.until("placement");
    const [first, second] = m.state.initiative as [string, string];
    handleTimeout(m.state, m.ctx);
    removeSeat(m.state, second, m.ctx);
    expect(m.state.placementQueue).not.toContain(second);
    expect(m.state.phase).toBe("placement");
    m.until("fair");
    m.give(first, { cloth: 1 });
    m.send(first, {
      type: "create_offer",
      toId: null,
      give: bundle({ cloth: 1 }),
      want: bundle({ glass: 1 }),
    });
    removeSeat(m.state, first, m.ctx);
    expect(m.state.offers).toEqual([]);
    expect(m.state.buildings.some((b) => b.playerId === first)).toBe(true);
    // Only one left: the match ends and they can't lose to who left.
    expect(m.state.phase).toBe("final");
    expect(m.state.ranking!.filter((r) => r.winner)).toHaveLength(1);
  });
});

describe("requests", () => {
  it("ignores a repeated reqId", () => {
    const m = match(3);
    m.until("fair");
    m.give("p0", { cloth: 9 });
    const input = { type: "bank_trade", give: "cloth", get: "glass", reqId: "same" } as const;
    m.state.bazaarLinked = [];
    applyInput(m.state, "p0", input, m.ctx);
    applyInput(m.state, "p0", input, m.ctx);
    expect(m.state.hands.p0).toEqual(bundle({ cloth: 6, glass: 1 }));
  });

  it("validates everything that comes from outside", () => {
    const ok = bundle({ cloth: 1 });
    const offer = { type: "create_offer", toId: null, give: ok, want: ok, reqId: "a" };
    expect(parseInput(offer)).toEqual(offer);
    for (const bad of [
      null,
      7,
      [],
      { type: "ready", value: true },
      { type: "ready", value: true, reqId: "x".repeat(65) },
      { type: "ready", value: 1, reqId: "a" },
      { ...offer, give: { ...ok, cloth: -1 } },
      { ...offer, give: { ...ok, cloth: 1.5 } },
      { ...offer, give: { ...ok, cloth: config.MAX_OFFER_UNITS + 1 } },
      { ...offer, give: { cloth: 1 } },
      { ...offer, toId: 3 },
      { type: "vote", sector: 8, reqId: "a" },
      { type: "bank_trade", give: "__proto__", get: "cloth", reqId: "a" },
      { type: "add_action", action: { kind: "nope" }, reqId: "a" },
      { type: "remove_action", index: -1, reqId: "a" },
      JSON.parse('{"__proto__": {"type": "ready", "value": true, "reqId": "a"}}'),
    ]) {
      expect(parseInput(bad)).toBeNull();
    }
    expect(getIsle("__proto__")).toBeUndefined();
  });
});
