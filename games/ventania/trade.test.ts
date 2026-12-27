/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import { MAX_OPEN_OFFERS } from "./constants";
import { turnOf } from "./test-helpers";
import type { InventionKind } from "./types";

const cloth = (n: number) => bundle({ cloth: n });
const glass = (n: number) => bundle({ glass: n });

function table() {
  const m = turnOf();
  const [b, c] = m.others as [string, string];
  m.give(m.me, { cloth: 4 });
  m.give(b, { glass: 2 });
  m.give(c, { glass: 1 });
  const offer = (from: string, toId: string | null, give = cloth(1), want = glass(1)) =>
    m.send(from, { type: "create_offer", toId, give, want });
  return { ...m, b, c, offer };
}

describe("offers", () => {
  it("swap at once, and the others can no longer accept", () => {
    const m = table();
    expect(m.offer(m.me, null).ok).toBe(true);
    const { id } = m.state.offers[0]!;
    expect(m.send(m.b, { type: "accept_offer", offerId: id }).ok).toBe(true);
    expect(m.state.hands[m.me]).toEqual(bundle({ cloth: 3, glass: 1 }));
    expect(m.state.hands[m.b]).toEqual(bundle({ cloth: 1, glass: 1 }));
    expect(m.send(m.c, { type: "accept_offer", offerId: id }).ok).toBe(false);
    expect(m.state.log).toMatchObject([{ kind: "trade", playerId: m.me, withId: m.b }]);
  });

  it("always involve the active player", () => {
    const m = table();
    expect(m.offer(m.b, null, glass(1), cloth(1)).ok).toBe(false);
    expect(m.offer(m.b, m.c, glass(1), cloth(1)).ok).toBe(false);
    expect(m.offer(m.b, m.me, glass(1), cloth(1)).ok).toBe(true);
  });

  it("refuse what can't be paid, empty sides, the same resource twice and too many", () => {
    const m = table();
    expect(m.offer(m.me, null, cloth(5)).ok).toBe(false);
    expect(m.offer(m.me, null, cloth(0)).ok).toBe(false);
    expect(m.offer(m.me, null, cloth(1), cloth(1)).ok).toBe(false);
    for (let i = 0; i < MAX_OPEN_OFFERS; i++) expect(m.offer(m.me, null).ok).toBe(true);
    expect(m.offer(m.me, null).ok).toBe(false);
  });

  it("a counter offer goes back to the author; the offer stays for the others", () => {
    const m = table();
    m.offer(m.me, null);
    const { id } = m.state.offers[0]!;
    const counter = { type: "counter_offer", offerId: id, give: glass(1), want: cloth(2) } as const;
    expect(m.send(m.b, counter).ok).toBe(true);
    expect(m.state.offers).toMatchObject([
      { id, refusedBy: [m.b] },
      { fromId: m.b, toId: m.me, isCounter: true },
    ]);
  });

  it("disappear when their author can't pay anymore and when the turn ends", () => {
    const m = table();
    m.offer(m.me, null, cloth(3));
    m.offer(m.me, null, cloth(1));
    m.send(m.me, { type: "bank_trade", give: "cloth", get: "amber" });
    expect(m.state.offers).toHaveLength(1);
    m.send(m.me, { type: "end_turn" });
    expect(m.state.offers).toEqual([]);
  });
});

describe("bank and inventions", () => {
  function holding(kind: InventionKind) {
    const m = table();
    m.state.inventions[m.me] = [{ id: "card", kind }];
    return m;
  }

  it("trades 3 for 1, only for the active player", () => {
    const m = table();
    expect(m.send(m.me, { type: "bank_trade", give: "cloth", get: "amber" }).ok).toBe(true);
    expect(m.state.hands[m.me]).toEqual(bundle({ cloth: 1, amber: 1 }));
    expect(m.send(m.me, { type: "bank_trade", give: "cloth", get: "amber" }).ok).toBe(false);
    m.give(m.b, { glass: 3 });
    expect(m.send(m.b, { type: "bank_trade", give: "glass", get: "amber" }).ok).toBe(false);
  });

  it("the seal makes 2 trades cost 1", () => {
    const m = holding("seal");
    m.send(m.me, { type: "play_invention", cardId: "card" });
    for (let i = 0; i < 2; i++) m.send(m.me, { type: "bank_trade", give: "cloth", get: "amber" });
    expect(m.state.hands[m.me]).toEqual(bundle({ cloth: 2, amber: 2 }));
    expect(m.send(m.me, { type: "bank_trade", give: "cloth", get: "amber" }).ok).toBe(false);
  });

  it("the rope pays one bridge and the voucher one unit of an order", () => {
    const rope = holding("rope");
    rope.give(rope.me, {});
    rope.send(rope.me, { type: "play_invention", cardId: "card" });
    expect(rope.state.perks.freeBridge).toBe(true);
    const voucher = holding("voucher");
    voucher.state.orders[0]!.card = {
      id: "x",
      name: "X",
      prestige: 1,
      cost: bundle({ cloth: 5 }),
    };
    const order = { type: "build", action: { kind: "order", orderId: "x" } } as const;
    expect(voucher.send(voucher.me, order).ok).toBe(false);
    voucher.send(voucher.me, { type: "play_invention", cardId: "card" });
    expect(voucher.send(voucher.me, order).ok).toBe(true);
    expect(voucher.state.hands[voucher.me]).toEqual(bundle());
  });

  it("the bellows needs its 2 picks", () => {
    const m = holding("bellows");
    const play = { type: "play_invention", cardId: "card" } as const;
    expect(m.send(m.me, play).ok).toBe(false);
    expect(m.send(m.me, { ...play, picks: ["amber", "amber"] }).ok).toBe(true);
    expect(m.state.hands[m.me]).toEqual(bundle({ cloth: 4, amber: 2 }));
  });

  it("a card is not played in the turn it was bought, and only one is played per turn", () => {
    const m = holding("seal");
    m.give(m.me, { seeds: 1, glass: 1, amber: 1 });
    m.send(m.me, { type: "build", action: { kind: "invention" } });
    const bought = m.state.inventions[m.me]!.find((c) => c.id !== "card")!;
    expect(m.send(m.me, { type: "play_invention", cardId: bought.id }).ok).toBe(false);
    expect(m.send(m.me, { type: "play_invention", cardId: "card" }).ok).toBe(true);
    m.state.freshInventions = [];
    expect(m.send(m.me, { type: "play_invention", cardId: bought.id }).ok).toBe(false);
  });
});
