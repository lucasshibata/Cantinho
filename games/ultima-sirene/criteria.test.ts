/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { CARD_SHOW_MS, COLOSSUS_ROUND, HORDE_STEP_MS, DANGERS, MAX_ZOMBIES } from "./constants";
import { chooseDestinations } from "./horde";
import { neighbors } from "./map";
import { BANDSTAND, CENTER, CLOCK, HARBOR, MILL, POST, STATION, WEST, Table } from "./test-helpers";

const table = (players = 2) => new Table(players).start().kitted().quiet();

describe("section 15", () => {
  it("criterion 1: two actions on the same target or item run in turn, the invalid one costing nothing", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    const zombie = t.zombie("walker", CENTER);
    t.zombie("walker", "school");
    t.dice(6, 6).do("a", {
      type: "attack",
      item: t.held("a", "pipe").id,
      place: CENTER,
      target: zombie.id,
    });
    t.refuse("b", {
      type: "attack",
      item: t.held("b", "pipe").id,
      place: CENTER,
      target: zombie.id,
    });
    const item = { id: 999, kind: "axe", charges: null } as const;
    t.state.floor[CENTER] = [item];
    t.do("a", { type: "pickup", item: 999 });
    expect(t.refuse("b", { type: "pickup", item: 999 })).toBe("Esse item não está mais aqui");
    expect(t.survivor("b").energy).toBe(3);
  });

  it("criterion 2: leaving a place with an active zombie costs 2", () => {
    const t = table().put("a", CENTER).put("b", BANDSTAND);
    t.zombie("walker", CENTER);
    expect(t.view("a").actions?.moves.map((m) => m.energy)).toContain(2);
    t.do("a", { type: "move", to: POST }).do("b", { type: "move", to: WEST });
    // b leaves a place without zombies.
    expect([t.survivor("a").energy, t.survivor("b").energy]).toEqual([1, 2]);
  });

  it("criterion 3: the horde goes for alert minus distance, with doors, then distance and map order", () => {
    const t = table().put("a", "school").put("b", WEST);
    const walker = t.zombie("walker", CENTER);
    const target = () => chooseDestinations(t.state, new Set())[walker.id];
    t.state.noise = { school: 3 };
    // school: 4 - 3 (closed door) = 1; west: 1 - 2 = -1.
    expect(target()).toBe("school");
    t.door(CENTER, "school", "reinforced");
    // Around through the workshops costs 5 too: 4 - 5 = -1, tied with west, which is nearer.
    expect(target()).toBe(WEST);
    t.state.noise = { [BANDSTAND]: 1, [POST]: 1 };
    t.put("a", "s4-4").put("b", "s4-4");
    // bandstand and post: 1 - 1, same distance: the first of the map.
    expect(target()).toBe(BANDSTAND);
    t.state.noise = {};
    t.put("a", "school");
    t.state.survivors.splice(1);
    t.survivor("a").status = "down";
    expect(target()).toBeUndefined();
  });

  it("criterion 4: the alarm clock draws walkers away, not sniffers", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    const walker = t.zombie("walker", STATION);
    const sniffer = t.zombie("sniffer", STATION);
    t.put("a", BANDSTAND).put("b", BANDSTAND);
    t.do("a", { type: "use", item: t.item("a", "alarm").id, place: CLOCK });
    expect(t.survivor("a").noise).toBe(0);
    const destinations = chooseDestinations(t.state, new Set());
    expect(destinations[walker.id]).toBe(CLOCK);
    expect(destinations[sniffer.id]).toBe(BANDSTAND);
  });

  it("criterion 5: zombies damage doors and only pass after destroying them", () => {
    const t = table();
    const door = t.door(CENTER, "school");
    const walker = t.zombie("walker", CENTER);
    for (const hp of [2, 1, 0]) {
      t.endRound();
      expect(door.hp).toBe(hp);
      expect(walker.place).toBe(CENTER);
    }
    expect(door.state).toBe("destroyed");
    t.endRound();
    expect(walker.place).toBe("school");
  });

  it("criterion 5: the first one destroys the door and the next ones go through", () => {
    const t = table();
    const door = t.door(CENTER, "school", "closed");
    t.zombie("armored", CENTER);
    const walker = t.zombie("walker", CENTER);
    t.endRound();
    expect(door.state).toBe("destroyed");
    expect(walker.place).toBe("school");
  });

  it("criterion 6: who arrives does not attack, but a sniffer with movement left does", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    const walker = t.zombie("walker", BANDSTAND);
    const slow = t.zombie("sniffer", HARBOR);
    const quick = t.zombie("sniffer", POST);
    t.endRound();
    expect([walker.place, slow.place, quick.place]).toEqual([CENTER, CENTER, CENTER]);
    // harbor is two steps away (no movement left); post is next door.
    expect(t.events("bitten").map((e) => e.by)).toEqual(["sniffer"]);
  });

  it("criterion 7: attacks go round starting by who made the most noise", () => {
    const t = table(3);
    for (const s of t.state.survivors) s.place = CENTER;
    t.do("c", { type: "shout" }).do("b", {
      type: "use",
      item: t.item("b", "molotov").id,
      place: CENTER,
    });
    t.survivor("c").noise = 1;
    for (const s of t.state.survivors) s.health = 6;
    t.survivor("a").health = 5;
    for (let i = 0; i < 4; i++) t.zombie("walker", CENTER);
    t.endRound();
    expect(t.events("bitten").map((e) => e.playerId)).toEqual(["b", "c", "a", "b"]);
  });

  it("criterion 8: who is down dies at the end of the next round unless revived", () => {
    const t = table(3).put("a", CENTER).put("b", WEST).put("c", WEST);
    t.survivor("a").health = 1;
    t.zombie("walker", CENTER);
    t.endRound();
    expect(t.survivor("a").status).toBe("down");
    expect(t.view("a").survivors[0]?.roundsToLive).toBe(1);
    t.quiet().endRound();
    expect(t.survivor("a").status).toBe("dead");
  });

  it("criterion 8: a revived one dies at once on the second fall", () => {
    const t = table(3).put("a", CENTER).put("b", CENTER).put("c", WEST);
    t.survivor("a").health = 1;
    t.survivor("a").noise = 5;
    t.zombie("walker", CENTER);
    t.ready().horde();
    t.quiet().do("b", { type: "revive", targetId: "a" });
    expect(t.survivor("a")).toMatchObject({ status: "standing", health: 2, downRound: null });
    expect(t.survivor("b")).toMatchObject({ energy: 1, stats: { revives: 1 } });
    t.survivor("a").health = 1;
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: CENTER });
    expect(t.survivor("a").status).toBe("dead");
  });

  it("criterion 9: the mission items of the dead stay on the floor and can be taken", () => {
    const t = table(3).put("a", CENTER).put("b", CENTER).put("c", WEST);
    const antenna = t.item("a", "antenna");
    Object.assign(t.survivor("a"), { health: 1, falls: 1 });
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: CENTER });
    expect(t.survivor("a")).toMatchObject({ status: "dead", items: [] });
    expect(t.state.floor[CENTER]).toContain(antenna);
    t.refuse("b", { type: "pickup", item: antenna.id });
    t.do("b", { type: "take", item: antenna.id });
    expect(t.survivor("b").items).toContain(antenna);
  });

  it("criterion 10: who is in a house only shows up when somebody opens or enters it", () => {
    const t = new Table().start();
    expect(t.state.zombies).toEqual([]);
    t.state.groups = [];
    t.cards("pair", "silence")
      .put("a", MILL)
      .do("a", { type: "open", door: t.door(MILL, "police").id });
    expect(t.state.zombies.map((z) => [z.kind, z.place])).toEqual([["walker", "police"]]);
  });

  it("criterion 11: mission 1 is won by installing the parts, holding the transmission and going back to the gate", () => {
    const t = table(3);
    for (const [id, place] of [
      ["a", "cells"],
      ["b", "storage"],
      ["c", "garage"],
    ] as const) {
      t.put(id, place).do(id, { type: "take", item: t.state.floor[place]![0]!.id });
    }
    for (const id of ["a", "b", "c"]) {
      t.put(id, "radio").do(id, { type: "install", item: t.held(id, "antenna").id }).determined();
    }
    expect(t.state.progress).toMatchObject({ installed: 3, broadcast: { from: 2, held: 0 } });
    t.endRound().quiet();
    expect(t.state.noise.radio).toBe(5);
    t.endRound().quiet();
    expect(t.state.progress.broadcast?.held).toBe(1);
    t.endRound().quiet();
    expect(t.state).toMatchObject({ phase: "survivors", progress: { escape: true } });
    expect(t.state.noise.radio).toBeUndefined();
    const [near] = neighbors(t.state.layout, t.state.gate!);
    for (const id of ["a", "b", "c"]) t.put(id, near!);
    t.do("a", { type: "move", to: t.state.gate! }).do("b", { type: "move", to: t.state.gate! });
    expect(t.state.phase).toBe("survivors");
    t.do("c", { type: "move", to: t.state.gate! });
    expect(t.state).toMatchObject({ phase: "final", result: "won" });
  });

  it("criterion 11: the transmission starts over when nobody stands at the radio", () => {
    const t = table().put("a", "radio");
    t.state.progress.broadcast = { from: 1, held: 1 };
    t.put("a", CENTER).endRound();
    expect(t.state.progress.broadcast).toEqual({ from: 2, held: 0 });
    expect(t.state.noise.radio).toBe(5);
    expect(t.events("broadcast").at(-1)?.what).toBe("restarted");
  });

  it("criterion 11: lost when nobody is left standing", () => {
    const t = table();
    for (const s of t.state.survivors) Object.assign(s, { place: CENTER, health: 1 });
    t.zombie("walker", CENTER);
    t.zombie("walker", CENTER);
    t.ready();
    expect(t.state).toMatchObject({ phase: "final", result: "all_down" });
  });

  it("has no last round: only falling loses", () => {
    const t = table();
    t.state.round = 50;
    t.endRound();
    expect(t.state).toMatchObject({ phase: "survivors", round: 51, result: null });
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
    t.state.result = "all_down";
    t.state.phase = "final";
    same();
  });
});

describe("horde and arrival", () => {
  it("runs the steps in order, skipping the empty ones", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    t.zombie("screamer", HARBOR);
    t.zombie("walker", CENTER);
    t.zombie("walker", WEST);
    t.state.groups = ["s8-3"];
    t.ready();
    const steps: (string | null)[] = [];
    while (t.state.phase === "horde") {
      steps.push(t.state.hordeStep);
      const step = t.state.hordeStep!;
      expect(t.view("a").limitMs).toBe(step === "arrive" ? CARD_SHOW_MS : HORDE_STEP_MS[step]);
      t.timeout();
    }
    expect(steps).toEqual(["shout", "attack", "move", "arrive"]);
    expect(t.state.noise).toEqual({});
  });

  it("makes screamers shout instead of moving and tells equal moves together", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    const screamer = t.zombie("screamer", HARBOR);
    t.zombie("walker", WEST);
    t.zombie("walker", WEST);
    t.ready();
    expect(t.state.noise[CENTER]).toBe(3);
    t.horde();
    expect(screamer.place).toBe(HARBOR);
    expect(t.events("zombies_moved")).toMatchObject([{ count: 2, from: WEST, to: BANDSTAND }]);
  });

  it("keeps the whole step in the log", () => {
    const t = table().put("a", CENTER).put("b", CENTER);
    for (const s of t.state.survivors) s.health = s.maxHealth = 500;
    for (let i = 0; i < 80; i++) t.zombie("walker", CENTER);
    t.ready();
    expect(t.events("bitten")).toHaveLength(80);
  });

  it("lets in no more than the cap, but always the colossus", () => {
    const t = table();
    t.state.round = COLOSSUS_ROUND;
    for (let i = 0; i < MAX_ZOMBIES; i++) t.zombie("walker", "hospital");
    t.state.groups = ["s8-3", "s0-1"];
    t.cards("pair", "pair").ready();
    while (t.state.hordeStep !== "arrive") t.timeout();
    expect(t.state.zombies).toHaveLength(MAX_ZOMBIES + 1);
    expect(t.events("zombie_card")).toMatchObject([
      {
        card: "colossus",
        place: "s8-3",
        reason: "arrival",
        playerId: null,
        zombies: { colossus: 1 },
      },
      { card: "pair", place: "s8-3", zombies: {} },
      { card: "pair", place: "s0-1", zombies: {} },
    ]);
    expect(t.view("a").limitMs).toBeGreaterThan(0);
    expect(t.state.zombieDiscard).not.toContain("colossus");
  });

  it("draws one card per group, by the highest danger of who is alive", () => {
    const t = table();
    t.survivor("a").level = DANGERS[3]!.from;
    t.state.groups = ["s8-3", "s0-1"];
    t.cards("heavy", "stray").ready();
    expect(t.events("zombie_card")).toMatchObject([
      { place: "s8-3", card: "heavy", danger: 4, zombies: { armored: 2, walker: 2 } },
      { place: "s0-1", card: "stray", danger: 4, zombies: { walker: 3 } },
    ]);
    expect(t.state.hordeStep).toBe("arrive");
    expect(t.view("a").limitMs).toBe(2 * CARD_SHOW_MS);
    const dead = table();
    dead.survivor("a").level = DANGERS[3]!.from;
    dead.survivor("a").status = "dead";
    dead.turn("b");
    dead.state.groups = ["s8-3"];
    dead.cards("silence").ready();
    expect(dead.events("zombie_card")).toMatchObject([{ danger: 1, zombies: {} }]);
    expect(dead.state.hordeStep).toBe("arrive");
  });
});
