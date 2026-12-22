/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBotStep, matchTargets, nextMove, planTurn } from "./bot";
import { isValidMeld } from "./melds";
import { applyInput, createInitialState, type Ctx } from "./rules";
import type { BotLevel, Meld, State } from "./types";

const random = seededRandom(7);

const ctx = (): Ctx => ({
  now: 0,
  random,
  configurerId: null,
  isHuman: () => false,
  connected: () => true,
});

const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

describe("planTurn", () => {
  it("opens with a meld made only of its own rack", () => {
    const rack = ["r10a", "b10a", "y10a", "r1a", "b3a", "y13a"];
    for (const level of ["easy", "medium", "hard"] as BotLevel[]) {
      const plan = planTurn(rack, [], false, level, random);
      expect(plan).not.toBeNull();
      expect(plan!.target.some((m) => sameSet(m, ["r10a", "b10a", "y10a"]))).toBe(true);
      expect(plan!.target.every(isValidMeld)).toBe(true);
    }
  });

  it("opens with any meld of 3 rack tiles, however few points, and not without one", () => {
    const small = ["r1a", "r2a", "r3a", "b9a"];
    const none = ["r1a", "b3a", "y13a", "k7a"];
    for (const level of ["easy", "medium", "hard"] as BotLevel[]) {
      expect(planTurn(small, [], false, level, random)?.placed.sort()).toEqual(["r1a", "r2a", "r3a"]);
      expect(planTurn(none, [], false, level, random)).toBeNull();
    }
  });

  it("opens with a joker counted as what it stands for", () => {
    const plan = planTurn(["r10a", "b10a", "j1", "r1a"], [], false, "easy", random);
    expect(plan).not.toBeNull();
    expect(plan!.placed).toContain("j1");
  });

  it("never touches the table before opening", () => {
    const table = [["r3a", "r4a", "r5a"]];
    const plan = planTurn(["r6a", "k13a", "b1a"], table, false, "hard", random);
    expect(plan).toBeNull();
  });

  it("easy does not add tiles to the table; medium extends a run", () => {
    const table = [["r3a", "r4a", "r5a"]];
    const rack = ["r6a", "k13a", "b1a"];
    expect(planTurn(rack, table, true, "easy", random)).toBeNull();
    const plan = planTurn(rack, table, true, "medium", random);
    expect(plan).not.toBeNull();
    expect(plan!.placed).toEqual(["r6a"]);
    expect(plan!.target.some((m) => sameSet(m, ["r3a", "r4a", "r5a", "r6a"]))).toBe(true);
  });

  it("medium completes a group with the missing color", () => {
    const table = [["r8a", "b8a", "y8a"]];
    const plan = planTurn(["k8a", "r1a"], table, true, "medium", random);
    expect(plan!.placed).toEqual(["k8a"]);
  });

  it("hard rearranges the table to fit more tiles", () => {
    const table = [["r3a", "r4a", "r5a", "r6a"]];
    const rack = ["b6a", "y6a", "k1a", "k12a"];
    expect(planTurn(rack, table, true, "medium", random)).toBeNull();
    const plan = planTurn(rack, table, true, "hard", random);
    expect(plan).not.toBeNull();
    expect(plan!.placed.sort()).toEqual(["b6a", "y6a"]);
    expect(plan!.target.every(isValidMeld)).toBe(true);
    expect(sameSet(plan!.target.flat(), ["r3a", "r4a", "r5a", "r6a", "b6a", "y6a"])).toBe(true);
  });

  it("hard keeps every tile of the table on the table", () => {
    const table = [
      ["r1a", "r2a", "r3a"],
      ["b5a", "y5a", "k5a"],
    ];
    const plan = planTurn(["r5a", "r4a", "b9a"], table, true, "hard", random);
    expect(plan).not.toBeNull();
    const flat = plan!.target.flat();
    for (const id of table.flat()) expect(flat).toContain(id);
    expect(plan!.target.every(isValidMeld)).toBe(true);
  });

  it("hard does not change the role of a joker on the table", () => {
    // r4 J r6: the joker stands for r5. Dissolving it to place b5a/y5a/k5a... must not happen.
    const table = [["r4a", "j1", "r6a"]];
    const plan = planTurn(["r5a", "b5a", "y5a"], table, true, "hard", random);
    if (plan) {
      const meld = plan.target.find((m) => m.includes("j1"))!;
      // still a run of red with the joker between the 4 and the 6 (a 5 never replaces it)
      expect(meld.indexOf("j1")).toBe(meld.indexOf("r4a") + 1);
      expect(meld).not.toContain("r5a");
    }
  });
});

describe("executing a plan", () => {
  it("matches targets to the committed melds that grow into them", () => {
    const committed: Meld[] = [
      { id: "m1", tiles: ["r3a", "r4a", "r5a"] },
      { id: "m2", tiles: ["b5a", "y5a", "k5a"] },
    ];
    const target = [["r3a", "r4a", "r5a", "r6a"], ["b5a", "y5a", "k5a"], ["r9a", "r10a", "r11a"]];
    expect(matchTargets(target, committed)).toEqual(["m1", "m2", null]);
  });

  it("asks for a new meld first, then fills it by id", () => {
    const draft: Meld[] = [];
    const target = [["r9a", "r10a", "r11a"]];
    const first = nextMove(target, [null], [], draft);
    expect(first.input).toEqual({ type: "move", tileIds: ["r9a"], to: { kind: "new" } });
    const next = nextMove(target, [null], [], [{ id: "m1", tiles: ["r9a"] }]);
    expect(next.input).toEqual({ type: "move", tileIds: ["r10a"], to: { kind: "meld", meldId: "m1" } });
    expect(next.inPlace).toBe(1);
    const done = nextMove(target, [null], [], [{ id: "m1", tiles: ["r9a", "r10a", "r11a"] }]);
    expect(done.input).toBeNull();
  });
});

function stage(level: BotLevel, rack: string[], table: string[][], opened: boolean): State {
  const s = createInitialState([{ id: "a" }, { id: "b" }]);
  s.phase = "playing";
  s.options = { turnSeconds: null, rounds: 1, botLevel: level };
  s.round = 1;
  s.totalRounds = 1;
  s.racks = { a: [...rack], b: ["r1a", "b2a", "y3a"] };
  s.pool = ["k9b", "k10b"];
  s.table = table.map((tiles, i) => ({ id: `m${i + 1}`, tiles: [...tiles] }));
  s.nextMeldId = table.length + 1;
  s.opened = { a: opened, b: false };
  s.turnSeq = 1;
  s.turn = {
    playerId: "a",
    seq: 1,
    table: s.table.map((m) => ({ id: m.id, tiles: [...m.tiles] })),
    rack: [...rack],
    startedAt: 0,
    deadlineAt: null,
  };
  return s;
}

describe("decideBotStep", () => {
  it("is null off turn or outside playing", () => {
    const s = stage("hard", ["r10a", "b10a", "y10a"], [], false);
    expect(decideBotStep(s, "b", "hard", random)).toBeNull();
    s.phase = "round_end";
    expect(decideBotStep(s, "a", "hard", random)).toBeNull();
  });

  it("plays a whole turn through the engine: moves, then confirm", () => {
    const s = stage("hard", ["r10a", "b10a", "y10a", "r1a"], [], false);
    const keys: string[] = [];
    for (let i = 0; i < 10 && s.turn?.playerId === "a"; i++) {
      const step = decideBotStep(s, "a", "hard", random)!;
      expect(step).not.toBeNull();
      expect(keys).not.toContain(step.key);
      keys.push(step.key);
      const r = applyInput(s, "a", step.input, ctx());
      expect(r.ok).toBe(true);
    }
    expect(s.turn?.playerId).toBe("b");
    expect(s.opened.a).toBe(true);
    expect(s.table.flatMap((m) => m.tiles).sort()).toEqual(["b10a", "r10a", "y10a"]);
    expect(s.racks.a).toEqual(["r1a"]);
  });

  it("draws when there is no play", () => {
    const s = stage("medium", ["r1a", "b5a", "y9a"], [], false);
    const step = decideBotStep(s, "a", "medium", random)!;
    expect(step.input).toEqual({ type: "draw", seq: 1 });
  });

  it("undoes a draft someone else left half-way, then plays", () => {
    const s = stage("medium", ["r10a", "b10a", "y10a", "r1a"], [], false);
    s.turn!.table = [{ id: "m9", tiles: ["r1a"] }];
    s.turn!.rack = ["r10a", "b10a", "y10a"];
    expect(decideBotStep(s, "a", "medium", random)!.input).toEqual({ type: "undo" });
  });

  it("does not look at the pool or at other racks", () => {
    const rack = ["r4a", "b4a", "y4a", "r10a", "b10a", "y10a"];
    const one = stage("hard", rack, [], false);
    const two = stage("hard", rack, [], false);
    two.pool = ["k1b", "k2b", "k3b", "k4b"];
    two.racks.b = ["k13a", "k13b"];
    const a = decideBotStep(one, "a", "hard", seededRandom(3))!;
    const b = decideBotStep(two, "a", "hard", seededRandom(3))!;
    expect(b.input).toEqual(a.input);
    expect(b.delayMs).toBe(a.delayMs);
  });
});
