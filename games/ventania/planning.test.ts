/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { bundle, total } from "./bundle";
import * as config from "./constants";
import { validBridges } from "./network";
import { available } from "./planning";
import { match, type Match } from "./test-helpers";
import { buildPlayerView } from "./views";

const rich = { cloth: 5, copper: 5, seeds: 5, glass: 5, amber: 5 };

function planning(): Match {
  const m = match(3);
  m.until("planning");
  m.state.initiative = ["p0", "p1", "p2"];
  m.state.buildings = [];
  m.state.bridges = [];
  for (const id of m.state.seatIds) m.give(id, rich);
  return m;
}
const view = (m: Match, id: string) =>
  buildPlayerView(m.state, id, { now: 0, paused: false }).mine!;
const workshop = (nodeId: string) =>
  ({ type: "add_action", action: { kind: "workshop", nodeId } }) as const;
const own = (m: Match, id: string, nodeId: string) =>
  m.state.buildings.push({ nodeId, playerId: id, kind: "workshop" });
const link = (m: Match, id: string, edgeId: string) =>
  m.state.bridges.push({ playerId: id, edgeId });

describe("planning", () => {
  it("lets the second action depend on the first, and drops it with the first", () => {
    const m = planning();
    own(m, "p0", "i2-0");
    expect(m.send("p0", workshop("i2-1")).ok).toBe(false);
    m.send("p0", { type: "add_action", action: { kind: "bridge", edgeId: "i2-0~i2-1" } });
    expect(m.send("p0", workshop("i2-1")).ok).toBe(true);
    expect(m.send("p0", workshop("i2-0")).ok).toBe(false);
    m.send("p0", { type: "remove_action", index: 0 });
    expect(m.state.plans.p0).toEqual([]);
  });

  it("reserves the costs and pays nothing until it resolves", () => {
    const m = planning();
    own(m, "p0", "i2-0");
    m.give("p0", { cloth: 1, copper: 2, amber: 2 });
    m.send("p0", { type: "add_action", action: { kind: "atelier", nodeId: "i2-0" } });
    expect(view(m, "p0").resources).toEqual(bundle({ cloth: 1, copper: 2, amber: 2 }));
    expect(view(m, "p0").available).toEqual(bundle({ cloth: 1 }));
    const bridge = view(m, "p0").planning!.options.find((o) => o.kind === "bridge")!;
    expect(bridge.blocked).toBe("Falta 1 Cobre");
    expect(
      m.send("p0", { type: "add_action", action: { kind: "bridge", edgeId: "i2-0~i2-1" } }).ok,
    ).toBe(false);
    m.send("p0", { type: "remove_action", index: 0 });
    expect(view(m, "p0").available).toEqual(view(m, "p0").resources);
  });

  it("allows only 2 actions and the same order once", () => {
    const m = planning();
    const orderId = m.state.orders[0]!.card.id;
    const order = { type: "add_action", action: { kind: "order", orderId } } as const;
    expect(m.send("p0", order).ok).toBe(true);
    expect(m.send("p0", order).ok).toBe(false);
    m.send("p0", { type: "add_action", action: { kind: "invention" } });
    expect(m.send("p0", { type: "add_action", action: { kind: "invention" } }).ok).toBe(false);
    expect(view(m, "p0").planning!.options[0]!.blocked).toBe(
      `Você já programou ${config.MAX_ACTIONS} ações`,
    );
  });
});

describe("resolution conflicts", () => {
  it("does not count an action already paid as reserved", () => {
    const m = match(3);
    m.until("planning");
    m.give("p0", { cloth: 1, copper: 1 });
    const edgeId = validBridges(m.state, "p0")[0] as string;
    expect(m.send("p0", { type: "add_action", action: { kind: "bridge", edgeId } }).ok).toBe(true);
    expect(total(available(m.state, "p0"))).toBe(0);
    m.until("resolution");
    expect(m.state.resolved[0]?.ok).toBe(true);
    expect(available(m.state, "p0")).toEqual(bundle());
  });

  it("cancels the third guild on an isle, without charging", () => {
    const m = planning();
    for (const [id, from] of [
      ["p0", "i2-0"],
      ["p1", "i2-2"],
      ["p2", "i1-1"],
    ] as const)
      own(m, id, from);
    link(m, "p0", "i2-0~i2-1");
    link(m, "p1", "i2-1~i2-2");
    link(m, "p2", "i1-1~i2-1");
    for (const id of m.state.seatIds) expect(m.send(id, workshop("i2-1")).ok).toBe(true);
    m.until("round_end");
    expect(m.state.resolved.map((r) => r.ok)).toEqual([true, true, false]);
    expect(m.state.resolved[2]!.reason).toBe("A ilhota já está cheia");
    expect(m.state.hands.p2).toEqual(bundle(rich));
  });

  it("cancels the third bridge on a connection and the second delivery of an order", () => {
    const m = planning();
    for (const id of m.state.seatIds) own(m, id, "i2-0");
    const orderId = m.state.orders[0]!.card.id;
    for (const id of m.state.seatIds) {
      m.send(id, { type: "add_action", action: { kind: "bridge", edgeId: "i2-0~i2-1" } });
      m.send(id, { type: "add_action", action: { kind: "order", orderId } });
    }
    const cost = m.state.orders[0]!.card.cost;
    m.until("round_end");
    expect(m.state.resolved.map((r) => [r.playerId, r.slot, r.ok])).toEqual([
      ["p0", 1, true],
      ["p1", 1, true],
      ["p2", 1, false],
      ["p0", 2, true],
      ["p1", 2, false],
      ["p2", 2, false],
    ]);
    expect(m.state.ordersDelivered).toEqual({ p0: 1, p1: 0, p2: 0 });
    expect(m.state.hands.p2).toEqual(bundle(rich));
    expect(m.state.hands.p0!.cloth).toBe(rich.cloth - config.BRIDGE_COST.cloth - cost.cloth);
    expect(m.state.orders[0]!.deliveredBy).toBe("p0");
    m.until("wind");
    expect(m.state.orders[0]!.card.id).not.toBe(orderId);
    expect(m.state.orders.every((s) => s.deliveredBy === null)).toBe(true);
  });

  it("cancels an action whose first step failed", () => {
    const m = planning();
    own(m, "p0", "i2-0");
    m.send("p0", { type: "add_action", action: { kind: "bridge", edgeId: "i2-0~i2-1" } });
    m.send("p0", workshop("i2-1"));
    link(m, "p1", "i2-0~i2-1");
    link(m, "p2", "i2-0~i2-1");
    m.until("round_end");
    expect(m.state.resolved.map((r) => r.reason)).toEqual([
      "A ligação já está cheia",
      "Longe da sua rede",
    ]);
    expect(m.state.hands.p0).toEqual(bundle(rich));
  });
});
