import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import {
  canIncrement,
  counterDraft,
  draftProblem,
  emptyDraft,
  focusRatio,
  makeRequestId,
  newDirected,
  nextRequest,
  scrollFor,
  stepDraft,
  stepZoom,
} from "./controller-logic";
import { BAZAAR, isleId } from "./map";
import type { Offer } from "./types";

const offer: Offer = {
  id: "o1",
  fromId: "p-2",
  toId: "p-1",
  give: bundle({ glass: 1 }),
  want: bundle({ copper: 3 }),
  refusedBy: [],
  isCounter: false,
};

describe("offer draft", () => {
  const have = bundle({ copper: 2 });

  it("limits what I give to what I have", () => {
    let draft = emptyDraft();
    for (let i = 0; i < 5; i += 1) draft = stepDraft(draft, "give", "copper", 1, have);
    expect(draft.give.copper).toBe(2);
    expect(canIncrement(draft, "give", "cloth", have)).toBe(false);
  });

  it("never puts a resource on both sides", () => {
    const draft = stepDraft(emptyDraft(), "want", "copper", 1, have);
    expect(canIncrement(draft, "give", "copper", have)).toBe(false);
    expect(stepDraft(draft, "give", "copper", 1, have)).toBe(draft);
  });

  it("does not go below zero", () => {
    expect(stepDraft(emptyDraft(), "want", "amber", -1, have).want.amber).toBe(0);
  });

  it("counters with the sides swapped and clipped", () => {
    const draft = counterDraft(offer, have);
    expect(draft).toMatchObject({ toId: "p-2", counterOf: "o1" });
    expect(draft.give.copper).toBe(2);
    expect(draft.want.glass).toBe(1);
  });

  it("explains why it cannot be sent", () => {
    expect(draftProblem(emptyDraft(), have, "Limite de ofertas")).toBe("Limite de ofertas");
    expect(draftProblem(emptyDraft(), have, null)).toContain("dá");
    const stale = { ...emptyDraft(), give: bundle({ copper: 3 }), want: bundle({ glass: 1 }) };
    expect(draftProblem(stale, have, null)).toBe("Falta 1 Cobre");
    expect(draftProblem({ ...stale, give: bundle({ copper: 1 }) }, have, null)).toBeNull();
  });
});

describe("notices and map", () => {
  it("spots only new offers addressed to me", () => {
    const open = { ...offer, id: "o2", toId: null };
    expect(newDirected(new Set(), [{ offer }, { offer: open }], "p-1")).toEqual(["o1"]);
    expect(newDirected(new Set(["o1"]), [{ offer }], "p-1")).toEqual([]);
  });

  it("centers on the targets", () => {
    expect(focusRatio({})).toEqual({ x: 0.5, y: 0.5 });
    expect(focusRatio({ nodes: [BAZAAR] })).toEqual({ x: 0.5, y: 0.5 });
    expect(focusRatio({ nodes: [isleId(2, 2)] }).x).toBeGreaterThan(0.9);
  });

  it("keeps scroll and zoom inside their limits", () => {
    expect(scrollFor(0.5, 600, 300)).toBe(150);
    expect(scrollFor(0.95, 600, 300)).toBe(300);
    expect(scrollFor(0.05, 600, 300)).toBe(0);
    expect(stepZoom(0, -1)).toBe(0);
    expect(stepZoom(2, 1)).toBe(2);
  });
});

describe("request ids", () => {
  it("keeps the id of a repeated command and renews it for another", () => {
    const first = nextRequest(null, { type: "ready", value: true }, makeRequestId);
    expect(nextRequest(first, { type: "ready", value: true }, makeRequestId).reqId).toBe(
      first.reqId,
    );
    expect(nextRequest(first, { type: "ready", value: false }, makeRequestId).reqId).not.toBe(
      first.reqId,
    );
    expect(nextRequest(null, { type: "ready", value: true }, makeRequestId).reqId).not.toBe(
      first.reqId,
    );
  });
});
