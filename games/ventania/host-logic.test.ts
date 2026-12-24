import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import {
  cueFor,
  fitOffers,
  freshPiece,
  introStep,
  productionMarks,
  roundSummary,
} from "./host-logic";
import type { Offer, ResolvedAction } from "./types";

const offer = (id: string, kinds = 1): Offer => ({
  id,
  fromId: "a",
  toId: null,
  give: bundle({ cloth: 1, ...(kinds > 1 ? { copper: 1, seeds: 1 } : {}) }),
  want: bundle({ glass: 1 }),
  refusedBy: [],
  isCounter: false,
});

const action = (over: Partial<ResolvedAction>): ResolvedAction => ({
  playerId: "a",
  slot: 1,
  action: { kind: "bridge", edgeId: "bazaar~i0-0" },
  ok: true,
  reason: null,
  order: null,
  prestigeGained: 0,
  ...over,
});

describe("host logic", () => {
  it("maps events to sounds", () => {
    expect(cueFor({ type: "resolved", kind: "order", ok: false })).toBe("wrong");
    expect(cueFor({ type: "resolved", kind: "order", ok: true })).toBe("match");
    expect(cueFor({ type: "phase", phase: "wind" })).toBe("whoosh");
    expect(cueFor({ type: "phase", phase: "intro" })).toBeNull();
  });

  it("splits the intro clock between the steps", () => {
    expect(introStep(60_000, 60_000, 6)).toBe(0);
    expect(introStep(60_000, 49_000, 6)).toBe(1);
    expect(introStep(60_000, 0, 6)).toBe(5);
    expect(introStep(60_000, null, 6)).toBe(0);
  });

  it("shows the newest offers that fit", () => {
    const { shown, hidden } = fitOffers([offer("1"), offer("2", 3), offer("3")], 3);
    expect(shown.map((o) => o.id)).toEqual(["3", "2"]);
    expect(hidden).toBe(1);
  });

  it("places production labels only for existing buildings", () => {
    const marks = productionMarks({
      isles: { "i0-0": "cloth" },
      buildings: [{ nodeId: "i0-0", playerId: "a", kind: "workshop" }],
      production: [
        { nodeId: "i0-0", playerId: "a", amount: 2 },
        { nodeId: "i0-0", playerId: "b", amount: 2 },
      ],
    });
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ amount: 2, resource: "cloth" });
  });

  it("animates only what was really built", () => {
    expect(freshPiece(action({})).bridge).toEqual({ edgeId: "bazaar~i0-0", playerId: "a" });
    expect(freshPiece(action({ ok: false })).bridge).toBeNull();
    expect(freshPiece(null).node).toBeNull();
  });

  it("sums the round by player", () => {
    const rows = roundSummary(
      [action({ prestigeGained: 1 }), action({ ok: false, prestigeGained: 0 })],
      ["a", "b"],
    );
    expect(rows[0]).toEqual({ playerId: "a", prestige: 1, done: 1, orders: 0 });
    expect(rows[1]).toMatchObject({ playerId: "b", done: 0 });
  });
});
