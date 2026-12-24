/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import * as config from "./constants";
import { match, type Match } from "./test-helpers";
import { buildPlayerView, buildPublicView } from "./views";
import type { InventionKind } from "./types";

function fair(): Match {
  const m = match(3);
  m.until("fair");
  m.state.bazaarLinked = [];
  for (const id of m.state.seatIds) m.give(id, { cloth: 2, glass: 2 });
  return m;
}
const one = (resource: "cloth" | "glass" | "copper") => bundle({ [resource]: 1 });
const offerId = (m: Match) => m.state.offers[0]!.id;
const view = (m: Match, id: string) =>
  buildPlayerView(m.state, id, { now: m.ctx.now, paused: false }).mine!;

describe("offers", () => {
  it("lets only the first of two accepts take it", () => {
    const m = fair();
    m.send("p0", { type: "create_offer", toId: null, give: one("cloth"), want: one("glass") });
    const id = offerId(m);
    expect(m.send("p1", { type: "accept_offer", offerId: id }).ok).toBe(true);
    expect(m.send("p2", { type: "accept_offer", offerId: id }).ok).toBe(false);
    expect(m.state.hands.p0).toEqual(bundle({ cloth: 1, glass: 3 }));
    expect(m.state.hands.p1).toEqual(bundle({ cloth: 3, glass: 1 }));
    expect(m.state.hands.p2).toEqual(bundle({ cloth: 2, glass: 2 }));
    expect(m.state.trades).toEqual([{ id: expect.any(String), aId: "p0", bId: "p1" }]);
    expect(view(m, "p0").notice).toMatchObject({ tone: "good" });
    expect(view(m, "p2").notice).toMatchObject({ tone: "bad" });
  });

  it("cancels offers whose author spent the resource, and revalidates the other side", () => {
    const m = fair();
    m.give("p0", { cloth: 3 });
    m.send("p0", { type: "create_offer", toId: null, give: one("cloth"), want: one("copper") });
    const id = offerId(m);
    expect(view(m, "p1").fair!.incoming[0]!.blocked).toBe("Falta 1 Cobre");
    expect(m.send("p1", { type: "accept_offer", offerId: id }).ok).toBe(false);
    m.send("p0", { type: "bank_trade", give: "cloth", get: "glass" });
    expect(m.state.offers).toEqual([]);
    m.give("p1", { copper: 1 });
    expect(m.send("p1", { type: "accept_offer", offerId: id }).ok).toBe(false);
    expect(m.state.hands.p1).toEqual(one("copper"));
  });

  it("rejects empty sides, shared resources, missing goods, self and a fourth offer", () => {
    const m = fair();
    const make = (give = one("cloth"), want = one("glass"), toId: string | null = null) =>
      m.send("p0", { type: "create_offer", toId, give, want }).ok;
    expect(make(bundle())).toBe(false);
    expect(make(one("cloth"), one("cloth"))).toBe(false);
    expect(make(one("copper"))).toBe(false);
    expect(make(one("cloth"), one("glass"), "p0")).toBe(false);
    for (let i = 0; i < config.MAX_OPEN_OFFERS; i++) expect(make()).toBe(true);
    expect(make()).toBe(false);
    expect(view(m, "p0").fair!.offerBlocked).not.toBeNull();
  });

  it("counters: a directed original goes away, a public one only for who countered", () => {
    const m = fair();
    m.send("p0", { type: "create_offer", toId: null, give: one("cloth"), want: one("glass") });
    const publicId = offerId(m);
    m.send("p1", {
      type: "counter_offer",
      offerId: publicId,
      give: one("glass"),
      want: bundle({ cloth: 2 }),
    });
    expect(view(m, "p1").fair!.incoming).toEqual([]);
    expect(view(m, "p2").fair!.incoming).toHaveLength(1);
    expect(buildPublicView(m.state, { now: 0, paused: false }).publicOffers[0]!.refusedBy).toEqual(
      [],
    );
    const counter = view(m, "p0").fair!.incoming[0]!.offer;
    expect(counter).toMatchObject({ fromId: "p1", toId: "p0", isCounter: true });
    expect(view(m, "p2").fair!.incoming.some((i) => i.offer.id === counter.id)).toBe(false);
    m.send("p0", {
      type: "counter_offer",
      offerId: counter.id,
      give: one("cloth"),
      want: one("glass"),
    });
    expect(m.state.offers.some((o) => o.id === counter.id)).toBe(false);
  });

  it("refuses and cancels", () => {
    const m = fair();
    m.send("p0", { type: "create_offer", toId: "p1", give: one("cloth"), want: one("glass") });
    expect(m.send("p2", { type: "accept_offer", offerId: offerId(m) }).ok).toBe(false);
    m.send("p1", { type: "refuse_offer", offerId: offerId(m) });
    expect(m.state.offers).toEqual([]);
    m.send("p0", { type: "create_offer", toId: null, give: one("cloth"), want: one("glass") });
    expect(m.send("p1", { type: "cancel_offer", offerId: offerId(m) }).ok).toBe(false);
    expect(m.send("p0", { type: "cancel_offer", offerId: offerId(m) }).ok).toBe(true);
  });

  it("charges the bank 3, 2 with the Bazar", () => {
    const m = fair();
    m.give("p0", { cloth: 5 });
    m.send("p0", { type: "bank_trade", give: "cloth", get: "amber" });
    expect(m.state.hands.p0).toEqual(bundle({ cloth: 2, amber: 1 }));
    m.state.bazaarLinked = ["p0"];
    m.send("p0", { type: "bank_trade", give: "cloth", get: "amber" });
    expect(m.state.hands.p0).toEqual(bundle({ amber: 2 }));
    expect(m.send("p0", { type: "bank_trade", give: "cloth", get: "amber" }).ok).toBe(false);
  });
});

describe("inventions", () => {
  const holding = (kind: InventionKind) => {
    const m = fair();
    m.state.inventions.p0 = [
      { id: `${kind}-1`, kind },
      { id: `${kind}-2`, kind },
    ];
    return m;
  };
  const play = (m: Match, kind: InventionKind, extra = {}) =>
    m.send("p0", { type: "play_invention", cardId: `${kind}-1`, ...extra });

  it("Fole: two resources of choice, one invention per round", () => {
    const m = holding("bellows");
    expect(play(m, "bellows", { picks: ["amber"] }).ok).toBe(false);
    expect(play(m, "bellows", { picks: ["amber", "amber"] }).ok).toBe(true);
    expect(m.state.hands.p0!.amber).toBe(2);
    expect(
      m.send("p0", { type: "play_invention", cardId: "bellows-2", picks: ["amber", "amber"] }).ok,
    ).toBe(false);
    expect(m.state.inventionDiscard).toHaveLength(1);
  });

  it("Corda: the next bridge is free", () => {
    const m = holding("rope");
    play(m, "rope");
    m.until("planning");
    m.give("p0", {});
    const bridge = view(m, "p0").planning!.options.find((o) => o.kind === "bridge")!;
    expect(bridge).toMatchObject({ blocked: null, cost: bundle() });
    m.send("p0", { type: "add_action", action: { kind: "bridge", edgeId: bridge.targets[0]! } });
    m.until("round_end");
    expect(m.state.resolved.find((r) => r.playerId === "p0")).toMatchObject({ ok: true });
  });

  it("Selo: two bank trades at 1 for 1", () => {
    const m = holding("seal");
    play(m, "seal");
    for (let i = 0; i < config.SEAL_TRADES; i++)
      m.send("p0", { type: "bank_trade", give: "cloth", get: "copper" });
    expect(m.state.hands.p0).toEqual(bundle({ copper: 2, glass: 2 }));
    expect(view(m, "p0").fair).toMatchObject({ sealTrades: 0, bankRate: config.BANK_RATE });
  });

  it("Cata-vento: a breeze on my buildings of one sector", () => {
    const m = holding("vane");
    m.give("p0", {});
    m.state.buildings = [{ nodeId: "i0-3", playerId: "p0", kind: "atelier" }];
    expect(view(m, "p0").vaneSectors).toEqual([3]);
    expect(play(m, "vane", { sector: 1 }).ok).toBe(false);
    play(m, "vane", { sector: 3 });
    expect(m.state.hands.p0![m.state.isles["i0-3"]!]).toBe(2 * config.BREEZE_YIELD);
  });

  it("Vale: the next order needs one unit less of its most demanded resource", () => {
    const m = holding("voucher");
    play(m, "voucher");
    m.until("planning");
    m.state.orders[0] = {
      card: { id: "x", name: "x", prestige: 2, cost: bundle({ cloth: 3, copper: 1 }) },
      deliveredBy: null,
    };
    m.give("p0", { cloth: 2, copper: 1 });
    expect(view(m, "p0").planning!.orders[0]).toMatchObject({
      blocked: null,
      cost: bundle({ cloth: 2, copper: 1 }),
    });
  });
});
