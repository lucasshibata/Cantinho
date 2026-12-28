import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import {
  canIncrement,
  chosenVictim,
  counterDraft,
  draftProblem,
  emptyDraft,
  focusRatio,
  isleAhead,
  makeRequestId,
  newIncoming,
  nextRequest,
  normalizeDraft,
  scrollFor,
  sidesOfEdge,
  stepDraft,
  stepTribute,
  stepZoom,
} from "./controller-logic";
import { mapOf } from "./map";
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

describe("choices the server no longer offers", () => {
  it("retargets an offer", () => {
    const draft = { ...emptyDraft(), toId: "p-3" };
    expect(normalizeDraft(draft, ["p-2"], false).toId).toBe("p-2");
    expect(normalizeDraft(draft, ["p-2"], true).toId).toBeNull();
    expect(normalizeDraft(draft, ["p-3"], false)).toBe(draft);
    expect(normalizeDraft({ ...draft, counterOf: "o1" }, [], false).toId).toBe("p-3");
  });

  it("picks the only victim and drops an unknown one", () => {
    expect(chosenVictim(["p-2"], null)).toBe("p-2");
    expect(chosenVictim(["p-2", "p-3"], null)).toBeNull();
    expect(chosenVictim(["p-2", "p-3"], "p-3")).toBe("p-3");
    expect(chosenVictim([], "p-3")).toBeNull();
  });

  it("limits the tribute to what I hold and owe", () => {
    const have = bundle({ cloth: 1, copper: 5 });
    let give = bundle();
    give = stepTribute(give, "cloth", 1, have, 3);
    expect(stepTribute(give, "cloth", 1, have, 3)).toBe(give);
    give = stepTribute(stepTribute(give, "copper", 1, have, 3), "copper", 1, have, 3);
    expect(stepTribute(give, "copper", 1, have, 3)).toBe(give);
    expect(stepTribute(give, "amber", -1, have, 3).amber).toBe(0);
  });

  it("spots new offers, directed or public", () => {
    const open = { ...offer, id: "o2", toId: null };
    expect(newIncoming(new Set(["o1"]), [{ offer }, { offer: open }])).toEqual(["o2"]);
  });
});

describe("map", () => {
  const map = mapOf("small");
  const cloud = map.clouds[0];
  const edgeId = cloud?.edges[0] ?? "";

  it("names a bridge by the isles around it", () => {
    const sides = sidesOfEdge("small", edgeId);
    expect(sides).toHaveLength(2);
    const ahead = isleAhead("small", cloud?.id ?? "", edgeId);
    expect(ahead).not.toBeNull();
    expect(cloud?.isles).not.toContain(ahead);
    expect(isleAhead("small", "nowhere", edgeId)).toBeNull();
  });

  it("centers on the targets", () => {
    expect(focusRatio("small", {})).toEqual({ x: 0.5, y: 0.5 });
    expect(focusRatio("small", { isles: [map.lairId] }).y).toBeCloseTo(0.5);
    expect(focusRatio("large", { clouds: ["c0"] }).y).toBeLessThan(0.3);
    expect(focusRatio("small", { edges: [edgeId] }).y).toBeLessThan(0.5);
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
    const first = nextRequest(null, { type: "set_time", turnSeconds: 90 }, makeRequestId);
    expect(nextRequest(first, { type: "set_time", turnSeconds: 90 }, makeRequestId).reqId).toBe(
      first.reqId,
    );
    expect(
      nextRequest(first, { type: "set_time", turnSeconds: 120 }, makeRequestId).reqId,
    ).not.toBe(first.reqId);
    expect(nextRequest(null, { type: "set_time", turnSeconds: 90 }, makeRequestId).reqId).not.toBe(
      first.reqId,
    );
  });
});
