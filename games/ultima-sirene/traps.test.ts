import { describe, expect, it } from "vitest";
import type { TrapKind } from "./constants";
import { BANDSTAND, CENTER, POST, Table, WEST } from "./test-helpers";

/** a sets the trap at the crossing and stays two steps away, with b: the zombies cross it. */
function trapped(kind: TrapKind) {
  const t = new Table().start().quiet();
  t.put("a", BANDSTAND).put("b", WEST);
  t.do("a", { type: "use", item: t.item("a", kind).id });
  t.put("a", WEST);
  return t;
}

describe("traps", () => {
  it("are set where the survivor is, one per place, for 1 of energy", () => {
    const t = trapped("wire");
    expect(t.survivor("a")).toMatchObject({ energy: 2, items: [] });
    expect(t.host().places.find((p) => p.id === BANDSTAND)?.trap).toEqual({ kind: "wire", left: 4 });
    t.put("b", BANDSTAND);
    expect(t.refuse("b", { type: "use", item: t.item("b", "mine").id })).toBe("Já há uma armadilha aqui");
  });

  it("hurt no survivor, nor the zombies already there", () => {
    const t = new Table().start().quiet();
    t.put("a", CENTER).put("b", CENTER);
    t.zombie("walker", CENTER);
    t.do("a", { type: "use", item: t.item("a", "mine").id });
    t.do("b", { type: "move", to: BANDSTAND }).do("b", { type: "move", to: CENTER });
    expect(t.survivor("b").health).toBe(6);
    expect(t.state.zombies).toHaveLength(1);
    expect(t.state.traps).toHaveLength(1);
  });

  it("bear trap: only the first zombie, 3 of damage, and the level goes to who set it", () => {
    const t = trapped("bear_trap");
    t.zombie("armored", CENTER);
    t.zombie("walker", CENTER);
    t.endRound();
    expect(t.state.zombies.map((z) => z.kind)).toEqual(["walker"]);
    expect(t.survivor("a")).toMatchObject({ level: 1, stats: { kills: 1 } });
    expect(t.state.traps).toEqual([]);
    expect(t.state.itemDiscard).toEqual(["bear_trap"]);
    expect(t.events("trapped")).toMatchObject([{ trap: "bear_trap", place: BANDSTAND, hurt: 1, kills: ["armored"] }]);
  });

  it("barbed wire: 1 of damage to the next 4, over the rounds", () => {
    const t = trapped("wire");
    t.zombie("walker", CENTER);
    t.zombie("screamer", POST).health = 1;
    t.endRound();
    expect(t.state.zombies).toHaveLength(1);
    expect(t.state.traps).toMatchObject([{ left: 3, sprung: false }]);
  });

  it("mine: 2 of damage to everybody who comes in the same round, and is gone", () => {
    const t = trapped("mine");
    for (let i = 0; i < 5; i++) t.zombie("walker", CENTER);
    t.zombie("armored", CENTER);
    t.endRound();
    expect(t.state.zombies).toMatchObject([{ kind: "armored", health: 1 }]);
    expect(t.survivor("a").level).toBe(5);
    expect(t.state.traps).toEqual([]);
  });

  it("still leave the samples of the mission", () => {
    const t = new Table(2, 7, "sample").start().quiet();
    t.put("a", BANDSTAND).put("b", WEST).do("a", { type: "use", item: t.item("a", "bear_trap").id }).put("a", WEST);
    t.zombie("sniffer", CENTER);
    t.endRound();
    expect(t.state.progress.samples).toEqual(["sniffer"]);
    expect(t.state.floor[BANDSTAND]).toMatchObject([{ kind: "sample" }]);
  });
});
