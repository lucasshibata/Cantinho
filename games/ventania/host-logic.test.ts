import { describe, expect, it } from "vitest";
import { bundle } from "./bundle";
import {
  cueFor,
  fitOffers,
  freshPiece,
  gainsByPlayer,
  introStep,
  logText,
  productionMarks,
  seatsInOrder,
} from "./host-logic";
import { mapOf } from "./map";
import type { LogEntry, Offer, Production, SeatView } from "./types";

const offer = (id: string, kinds = 1): Offer => ({
  id,
  fromId: "a",
  toId: null,
  give: bundle({ cloth: 1, ...(kinds > 1 ? { copper: 1, seeds: 1 } : {}) }),
  want: bundle({ glass: 1 }),
  refusedBy: [],
  isCounter: false,
});

const cloudId = mapOf("small").clouds[0]?.id ?? "";

const harvest = (over: Partial<Production> = {}): Production => ({
  isleId: "i0-0",
  cloudId,
  playerId: "a",
  resource: "cloth",
  amount: 1,
  ...over,
});

const entry = (action: object): LogEntry => ({ id: "l1", playerId: "a", ...action }) as LogEntry;

describe("host logic", () => {
  it("maps events to sounds", () => {
    expect(cueFor({ type: "rolled", total: 7 })).toBe("curse");
    expect(cueFor({ type: "rolled", total: 8 })).toBe("dice");
    expect(cueFor({ type: "guardian_moved", stole: true })).toBe("death");
    expect(cueFor({ type: "built", playerId: "a", kind: "order" })).toBe("match");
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

  it("adds up the harvest by player, in turn order", () => {
    const rows = gainsByPlayer(
      [harvest(), harvest({ amount: 2 }), harvest({ playerId: "b", resource: "glass" })],
      ["b", "c", "a"],
    );
    expect(rows).toEqual([
      { playerId: "b", gains: bundle({ glass: 1 }) },
      { playerId: "a", gains: bundle({ cloth: 3 }) },
    ]);
  });

  it("merges the same resource of a cloud and stacks different ones", () => {
    const marks = productionMarks({
      mapSize: "small",
      production: [harvest(), harvest({ amount: 2 }), harvest({ resource: "glass" })],
    });
    expect(marks.map((m) => m.amount)).toEqual([3, 1]);
    expect(marks[1]?.y).toBeLessThan(marks[0]?.y ?? 0);
  });

  it("finds what was built last", () => {
    const view = { bases: [], bridges: [], log: [] };
    expect(freshPiece({ ...view, phase: "turn" })).toEqual({ cloud: null, edge: null });
    expect(
      freshPiece({ ...view, phase: "turn", log: [entry({ kind: "village", cloudId: "c1" })] }),
    ).toEqual({ cloud: "c1", edge: null });
    expect(
      freshPiece({
        ...view,
        phase: "placement",
        bases: [{ cloudId: "c2", playerId: "a", kind: "outpost" }],
      }).cloud,
    ).toBe("c2");
  });

  it("tells the log without private contents", () => {
    const isles = { x: { resource: "glass" as const, number: 8 } };
    const name = (id: string) => id.toUpperCase();
    expect(logText(entry({ kind: "trade", withId: "b" }), name, isles)).toBe("trocou com B");
    expect(logText(entry({ kind: "trade", withId: null }), name, isles)).toBe("trocou com o banco");
    expect(logText(entry({ kind: "guardian", isleId: "x", victimId: "b" }), name, isles)).toBe(
      "moveu o Guardião para Vidro 8 e roubou de B",
    );
    expect(logText(entry({ kind: "tribute", count: 1 }), name, isles)).toBe(
      "pagou 1 recurso de tributo",
    );
  });

  it("puts the seats out of the turn order last", () => {
    const seats = ["a", "b", "c"].map((playerId) => ({ playerId }) as SeatView);
    expect(seatsInOrder(seats, ["c", "a"]).map((s) => s.playerId)).toEqual(["c", "a", "b"]);
  });
});
