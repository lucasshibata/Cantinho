/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { ABSENT_READY_MS, COLOSSUS_ROUND, HORDE_STEP_MS, MAX_ZOMBIES, ROUNDS } from "./constants";
import { chooseDestinations } from "./horde";
import { Table } from "./test-helpers";

const table = (players = 2) => new Table(players).start().quiet();

describe("section 15", () => {
  it("criterion 1: two actions on the same target or item run in turn, the invalid one costing nothing", () => {
    const t = table().put("a", "center").put("b", "center");
    const zombie = t.zombie("walker", "center");
    t.zombie("walker", "school");
    t.dice(6, 6).do("a", { type: "attack", item: t.held("a", "pipe").id, place: "center", target: zombie.id });
    t.refuse("b", { type: "attack", item: t.held("b", "pipe").id, place: "center", target: zombie.id });
    const item = { id: 999, kind: "axe", charges: null } as const;
    t.state.floor.center = [item];
    t.do("a", { type: "pickup", item: 999 });
    expect(t.refuse("b", { type: "pickup", item: 999 })).toBe("Esse item não está mais aqui");
    expect(t.survivor("b").energy).toBe(4);
  });

  it("criterion 2: leaving a place with an active zombie costs 2", () => {
    const t = table().put("a", "center").put("b", "bandstand");
    t.zombie("walker", "center");
    t.zombie("walker", "bandstand", { dormant: true });
    expect(t.view("a").actions?.moves.map((m) => m.energy)).toContain(2);
    t.do("a", { type: "move", to: "post" }).do("b", { type: "move", to: "west" });
    expect([t.survivor("a").energy, t.survivor("b").energy]).toEqual([2, 3]);
  });

  it("criterion 3: the horde goes for alert minus distance, with doors, then distance and map order", () => {
    const t = table().put("a", "school").put("b", "west");
    const walker = t.zombie("walker", "center");
    const target = () => chooseDestinations(t.state, new Set())[walker.id];
    t.state.noise = { school: 3 };
    // school: 4 - 3 (closed door) = 1; west: 1 - 2 = -1.
    expect(target()).toBe("school");
    t.door("center", "school", "reinforced");
    // Around through the workshops costs 5 too: 4 - 5 = -1, tied with west, which is nearer.
    expect(target()).toBe("west");
    t.state.noise = { bandstand: 1, post: 1 };
    t.put("a", "harbor").put("b", "harbor");
    // bandstand and post: 1 - 1, same distance: the first of the map.
    expect(target()).toBe("bandstand");
    t.state.noise = {};
    t.put("a", "school");
    t.state.survivors.splice(1);
    t.survivor("a").status = "down";
    expect(target()).toBeUndefined();
  });

  it("criterion 4: the alarm clock draws walkers away, not sniffers", () => {
    const t = table().put("a", "center").put("b", "center");
    const walker = t.zombie("walker", "station");
    const sniffer = t.zombie("sniffer", "station");
    t.put("a", "bandstand").put("b", "bandstand");
    t.do("a", { type: "use", item: t.item("a", "alarm").id, place: "clock" });
    expect(t.survivor("a").noise).toBe(0);
    const destinations = chooseDestinations(t.state, new Set());
    expect(destinations[walker.id]).toBe("clock");
    expect(destinations[sniffer.id]).toBe("bandstand");
  });

  it("criterion 5: zombies damage doors and only pass after destroying them", () => {
    const t = table();
    const door = t.door("center", "school");
    const walker = t.zombie("walker", "center");
    for (const hp of [2, 1, 0]) {
      t.endRound();
      expect(door.hp).toBe(hp);
      expect(walker.place).toBe("center");
    }
    expect(door.state).toBe("destroyed");
    t.endRound();
    expect(walker.place).toBe("school");
  });

  it("criterion 5: the first one destroys the door and the next ones go through", () => {
    const t = table();
    const door = t.door("center", "school", "closed");
    t.zombie("armored", "center");
    const walker = t.zombie("walker", "center");
    t.endRound();
    expect(door.state).toBe("destroyed");
    expect(walker.place).toBe("school");
  });

  it("criterion 6: who arrives does not attack, but a sniffer with movement left does", () => {
    const t = table().put("a", "center").put("b", "center");
    const walker = t.zombie("walker", "bandstand");
    const slow = t.zombie("sniffer", "harbor");
    const quick = t.zombie("sniffer", "post");
    t.endRound();
    expect([walker.place, slow.place, quick.place]).toEqual(["center", "center", "center"]);
    // harbor is two steps away (no movement left); post is next door.
    expect(t.events("bitten").map((e) => e.by)).toEqual(["sniffer"]);
  });

  it("criterion 7: attacks go round starting by who made the most noise", () => {
    const t = table(3);
    for (const s of t.state.survivors) s.place = "center";
    t.do("c", { type: "shout" }).do("b", { type: "use", item: t.item("b", "molotov").id, place: "center" });
    t.survivor("c").noise = 1;
    for (const s of t.state.survivors) s.health = 6;
    t.survivor("a").health = 5;
    for (let i = 0; i < 4; i++) t.zombie("walker", "center");
    t.endRound();
    expect(t.events("bitten").map((e) => e.playerId)).toEqual(["b", "c", "a", "b"]);
  });

  it("criterion 8: who is down dies at the end of the next round unless revived", () => {
    const t = table(3).put("a", "center").put("b", "west").put("c", "west");
    t.survivor("a").health = 1;
    t.zombie("walker", "center");
    t.endRound();
    expect(t.survivor("a").status).toBe("down");
    expect(t.view("a").survivors[0]?.roundsToLive).toBe(1);
    t.quiet().endRound();
    expect(t.survivor("a").status).toBe("dead");
  });

  it("criterion 8: a revived one dies at once on the second fall", () => {
    const t = table(3).put("a", "center").put("b", "center").put("c", "west");
    t.survivor("a").health = 1;
    t.survivor("a").noise = 5;
    t.zombie("walker", "center");
    t.ready().horde();
    t.quiet().do("b", { type: "revive", targetId: "a" });
    expect(t.survivor("a")).toMatchObject({ status: "standing", health: 2, downRound: null });
    expect(t.survivor("b")).toMatchObject({ energy: 2, stats: { revives: 1 } });
    t.survivor("a").health = 1;
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: "center" });
    expect(t.survivor("a").status).toBe("dead");
  });

  it("criterion 9: the mission items of the dead stay on the floor and can be taken", () => {
    const t = table(3).put("a", "center").put("b", "center").put("c", "west");
    const antenna = t.item("a", "antenna");
    Object.assign(t.survivor("a"), { health: 1, falls: 1 });
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: "center" });
    expect(t.survivor("a")).toMatchObject({ status: "dead", items: [] });
    expect(t.state.floor.center).toContain(antenna);
    t.refuse("b", { type: "pickup", item: antenna.id });
    t.do("b", { type: "take", item: antenna.id });
    expect(t.survivor("b").items).toContain(antenna);
  });

  it("criterion 10: sleeping zombies do nothing until woken by a door or by damage", () => {
    const t = new Table().start();
    t.state.groups = [];
    const inPolice = t.state.zombies.find((z) => z.place === "cells")!;
    t.state.noise = { center: 9 };
    t.endRound();
    expect(inPolice).toMatchObject({ place: "cells", dormant: true });
    // Any door of the building, even away from their room.
    t.put("a", "mill").do("a", { type: "open", door: t.door("mill", "police").id });
    expect(inPolice.dormant).toBe(false);
    const inWard = t.state.zombies.find((z) => z.place === "ward")!;
    inWard.health = 3;
    t.put("a", "flowers").door("ward", "flowers", "open");
    t.do("a", { type: "use", item: t.item("a", "molotov").id, place: "ward" });
    expect(t.state.zombies).not.toContain(inWard);
  });

  it("criterion 11: mission 1 is won by installing the parts and holding the transmission", () => {
    const t = table(3);
    for (const [id, place] of [["a", "cells"], ["b", "storage"], ["c", "garage"]] as const) {
      t.put(id, place).do(id, { type: "take", item: t.state.floor[place]![0]!.id });
    }
    for (const id of ["a", "b", "c"]) {
      t.put(id, "radio").do(id, { type: "install", item: t.held(id, "antenna").id });
    }
    expect(t.state.progress).toMatchObject({ installed: 3, broadcast: { from: 2, held: 0 } });
    t.endRound().quiet();
    expect(t.state.noise.radio).toBe(5);
    t.endRound().quiet();
    expect(t.state.progress.broadcast?.held).toBe(1);
    t.endRound();
    expect(t.state).toMatchObject({ phase: "final", result: "won" });
  });

  it("criterion 11: the transmission starts over when nobody stands at the radio", () => {
    const t = table().put("a", "radio");
    t.state.progress.broadcast = { from: 1, held: 1 };
    t.put("a", "center").endRound();
    expect(t.state.progress.broadcast).toEqual({ from: 2, held: 0 });
    expect(t.state.noise.radio).toBe(5);
    expect(t.events("broadcast").at(-1)?.what).toBe("restarted");
  });

  it("criterion 11: lost when nobody is left standing", () => {
    const t = table();
    for (const s of t.state.survivors) Object.assign(s, { place: "center", health: 1 });
    t.zombie("walker", "center");
    t.zombie("walker", "center");
    t.ready();
    expect(t.state).toMatchObject({ phase: "final", result: "all_down" });
  });

  it("criterion 11: lost when the last round ends without the mission", () => {
    const t = table();
    t.state.round = ROUNDS;
    t.endRound();
    expect(t.state).toMatchObject({ phase: "final", result: "out_of_time", round: ROUNDS });
  });

  it("criterion 12: a mission completed at the end of the last round is a victory", () => {
    const t = table().put("a", "radio");
    t.state.round = ROUNDS;
    t.state.progress.broadcast = { from: ROUNDS - 1, held: 1 };
    t.endRound();
    expect(t.state.result).toBe("won");
  });

  it("criterion 13: reconnecting in any phase gives back the same view", () => {
    const t = new Table().start();
    const same = () => {
      const before = t.view("b");
      t.drop("b");
      t.reconnect("b");
      expect(t.view("b")).toEqual(before);
    };
    same();
    t.ready();
    expect(t.state.phase).toBe("horde");
    same();
    t.state.result = "out_of_time";
    t.state.phase = "final";
    same();
    expect(ABSENT_READY_MS).toBeGreaterThan(0);
  });
});

describe("horde and arrival", () => {
  it("runs the steps in order, skipping the empty ones", () => {
    const t = table().put("a", "center").put("b", "center");
    t.zombie("screamer", "harbor");
    t.zombie("walker", "center");
    t.zombie("walker", "west");
    t.state.groups = ["river"];
    t.ready();
    const steps: (string | null)[] = [];
    while (t.state.phase === "horde") {
      steps.push(t.state.hordeStep);
      expect(t.view("a").limitMs).toBe(HORDE_STEP_MS[t.state.hordeStep!]);
      t.timeout();
    }
    expect(steps).toEqual(["shout", "attack", "move", "arrive"]);
    expect(t.state.noise).toEqual({});
  });

  it("makes screamers shout instead of moving and tells equal moves together", () => {
    const t = table().put("a", "center").put("b", "center");
    const screamer = t.zombie("screamer", "harbor");
    t.zombie("walker", "west");
    t.zombie("walker", "west");
    t.ready();
    expect(t.state.noise.center).toBe(3);
    t.horde();
    expect(screamer.place).toBe("harbor");
    expect(t.events("zombies_moved")).toMatchObject([{ count: 2, from: "west", to: "bandstand" }]);
  });

  it("keeps the whole step in the log", () => {
    const t = table().put("a", "center").put("b", "center");
    for (const s of t.state.survivors) s.health = s.maxHealth = 500;
    for (let i = 0; i < 80; i++) t.zombie("walker", "center");
    t.ready();
    expect(t.events("bitten")).toHaveLength(80);
  });

  it("lets in no more than the cap, but always the colossus", () => {
    const t = table();
    t.state.round = COLOSSUS_ROUND;
    for (let i = 0; i < MAX_ZOMBIES; i++) t.zombie("walker", "hospital", { dormant: true });
    t.state.groups = ["river", "west"];
    t.ready();
    expect(t.state.zombies).toHaveLength(MAX_ZOMBIES + 1);
    expect(t.events("arrived")).toMatchObject([{ place: "river", die: null, zombies: { colossus: 1 } }]);
  });

  it("rolls one die per group in the tier of the round", () => {
    const t = table();
    t.state.round = 10;
    t.state.groups = ["river", "west"];
    t.dice(6, 1).ready();
    expect(t.events("arrived")).toMatchObject([
      { place: "river", die: 6, zombies: { armored: 2, walker: 2 } },
      { place: "west", die: 1, zombies: { walker: 4 } },
    ]);
  });
});
