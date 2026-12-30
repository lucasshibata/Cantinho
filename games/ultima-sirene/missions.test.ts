/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { COLOSSUS_ROUND, DIFFICULTIES, GROUPS_BY_PLAYERS, PERK_MS } from "./constants";
import { neighbors, MISSIONS, type MissionId } from "./map";
import { Table } from "./test-helpers";

const table = (mission: MissionId, players = 2) => new Table(players, 7, mission).start().quiet();

/** Everything of the mission delivered by a. */
const delivered = (mission: MissionId, players = 2) => {
  const t = table(mission, players);
  t.state.progress.installed = MISSIONS[mission].total;
  t.state.floor = {};
  return t;
};

describe("criterion 11: mission 2, the last bus", () => {
  it("is won by bringing the key and the cans to the square and leaving together", () => {
    const t = table("bus", 3);
    const carry = [
      ["a", "cells", "key"],
      ["b", "storage", "canister"],
      ["c", "garage", "canister"],
    ] as const;
    for (const [id, place, kind] of carry) {
      t.put(id, place).do(id, { type: "take", item: t.state.floor[place]![0]!.id });
      expect(t.held(id, kind)).toBeDefined();
    }
    expect(t.refuse("a", { type: "install", item: t.held("a", "key").id })).toContain("Praça Central");
    for (const [id, , kind] of carry)
      t.put(id, "plaza").do(id, { type: "install", item: t.held(id, kind).id }).determined();
    expect(t.state.noise.plaza).toBe(3);
    expect(t.view("c").actions?.depart).toMatchObject({ blocked: null, left: [] });
    t.do("c", { type: "depart" });
    expect(t.state).toMatchObject({ phase: "final", result: "won" });
  });

  it("only leaves with nobody standing elsewhere, no zombies and half of the group standing", () => {
    const t = delivered("bus", 4);
    t.put("a", "plaza").put("b", "s2-1").put("c", "plaza").put("d", "plaza");
    expect(t.refuse("a", { type: "depart" })).toContain("Todos");
    Object.assign(t.survivor("b"), { status: "down", health: 0, downRound: 1, falls: 1 });
    expect(t.turn("a").view("a").actions?.depart).toMatchObject({ blocked: null, left: ["b"] });
    t.zombie("walker", "plaza");
    expect(t.refuse("a", { type: "depart" })).toBe("Há zumbis aqui");
    t.quiet();
    // Down at the bus: they go, but don't count for the half.
    for (const id of ["c", "d"]) Object.assign(t.survivor(id), { status: "down", health: 0, downRound: 1, falls: 1 });
    expect(t.refuse("a", { type: "depart" })).toContain("2");
    expect(t.turn("a").view("a").actions?.depart?.left).toEqual(["b"]);
  });

  it("is lost when not enough people are left alive", () => {
    const t = delivered("bus", 4);
    for (const id of ["c", "d"]) Object.assign(t.survivor(id), { status: "dead", health: 0 });
    t.endRound();
    expect(t.state.phase).toBe("survivors");
    Object.assign(t.survivor("b"), { status: "dead", health: 0 });
    t.endRound();
    expect(t.state).toMatchObject({ phase: "final", result: "too_few" });
  });

  it("doesn't count who left the room in the half", () => {
    const t = delivered("bus", 4);
    t.leave("b").leave("c").leave("d");
    expect(t.state.phase).toBe("survivors");
    t.put("a", "plaza").do("a", { type: "depart" });
    expect(t.state.result).toBe("won");
  });
});

describe("criterion 11: mission 3, sample zero", () => {
  it("is won by hunting the three kinds, three researches and going back to the gate", () => {
    const t = table("sample", 3);
    for (const id of ["a", "b", "c"]) t.put(id, "hospital");
    t.item("a", "molotov");
    for (const kind of ["sniffer", "sniffer", "screamer", "armored", "walker"] as const) t.zombie(kind, "hospital");
    t.do("a", { type: "use", item: t.held("a", "molotov").id, place: "hospital" });
    expect(t.events("sample").map((e) => e.kind)).toEqual(["sniffer", "screamer", "armored"]);
    const samples = t.state.floor.hospital!.map((i) => i.id);
    expect(samples).toHaveLength(3);
    for (const id of ["a", "b", "c"]) Object.assign(t.survivor(id), { energy: 20, status: "standing", health: 5 });
    for (const item of samples) t.do("b", { type: "take", item }).do("b", { type: "install", item }).determined();
    t.do("a", { type: "research" });
    expect(t.refuse("a", { type: "research" })).toBe("Você já pesquisou nesta rodada");
    t.do("b", { type: "research" });
    expect(t.state.noise.hospital).toBe(3 + 2 + 2);
    expect(t.state.progress.escape).toBe(false);
    t.do("c", { type: "research" });
    expect(t.state.progress).toMatchObject({ research: 3, escape: true });
    expect(t.turn("a").view("a").actions?.research).toBeNull();
    const [near] = neighbors(t.state.layout, t.state.gate!);
    for (const id of ["a", "b", "c"]) t.put(id, near!);
    for (const id of ["a", "b", "c"]) t.do(id, { type: "move", to: t.state.gate! });
    expect(t.state.result).toBe("won");
  });

  it("always sends the kinds that nobody found, once their round comes", () => {
    const t = table("sample");
    for (const s of t.state.survivors) s.health = s.maxHealth = 500;
    const kinds = new Set<string>();
    for (let round = 1; round < 6; round++) {
      t.state.zombieDeck = Array(20).fill("silence");
      t.state.groups = ["s8-3"];
      t.endRound();
      for (const z of t.state.zombies) kinds.add(z.kind);
    }
    expect([...kinds].sort()).toEqual(["armored", "screamer", "sniffer"]);
    expect(t.state.zombies).toHaveLength(3);
  });
});

describe("difficulty", () => {
  it("changes the groups, never below one, and the round of the colossus", () => {
    const groups = (players: number, difficulty: "easy" | "normal" | "hard") => {
      const t = new Table(players);
      return t.do("a", { type: "difficulty", difficulty }).start().state.groups.length;
    };
    const usual = GROUPS_BY_PLAYERS[4]!;
    expect([groups(4, "easy"), groups(4, "normal"), groups(4, "hard")]).toEqual([usual - 1, usual, usual + 1]);
    expect(groups(2, "easy")).toBe(1);
    expect(DIFFICULTIES.normal.colossusRound).toBe(COLOSSUS_ROUND);
    const t = new Table(2).do("a", { type: "difficulty", difficulty: "hard" }).start().quiet();
    t.state.round = 7;
    t.endRound();
    expect(t.state.zombies.map((z) => z.kind)).toEqual(["colossus"]);
  });
});

describe("determination", () => {
  /** The first part is installed. */
  const first = (players = 3) => {
    const t = table("radio", players);
    t.put("a", "radio");
    t.do("a", { type: "install", item: t.item("a", "antenna").id });
    return t;
  };

  it("stops the match until everybody alive picks a bonus", () => {
    const t = table("radio", 4);
    Object.assign(t.survivor("c"), { status: "down", health: 0, downRound: 1, falls: 1 });
    Object.assign(t.survivor("d"), { status: "dead", health: 0 });
    t.survivor("b").health = 1;
    t.put("a", "radio").do("a", { type: "install", item: t.item("a", "antenna").id });
    expect(t.host().determination).toEqual({ waiting: ["a", "b", "c"], remainingMs: PERK_MS });
    expect(t.view("a")).toMatchObject({ actions: null, perkFor: "a" });
    expect(t.view("d").perkFor).toBeNull();
    t.refuse("a", { type: "shout" });
    t.do("a", { type: "perk", perk: "dice" }).do("b", { type: "perk", perk: "health" });
    expect(t.act("b", { type: "perk", perk: "dice" }).ok).toBe(false);
    t.do("c", { type: "perk", perk: "health" });
    expect(t.state).toMatchObject({ determination: null, turn: "a" });
    expect(t.survivor("b")).toMatchObject({ health: 3, maxHealth: 8 });
    expect(t.survivor("c")).toMatchObject({ health: 0, maxHealth: 8 });
    expect(t.view("a").actions?.attacks[0]?.dice).toBe(2);
    t.do("a", { type: "install", item: t.item("a", "antenna").id });
    expect(t.state.determination).toBeNull();
  });

  it("gives the energy, from the next round on, to who doesn't answer", () => {
    const t = first();
    t.do("a", { type: "perk", perk: "dice" }).timeout();
    expect(t.state.determination).toBeNull();
    expect(t.survivor("b")).toMatchObject({ perk: "energy", energy: 3 });
    t.quiet().endRound();
    expect([t.survivor("a").energy, t.survivor("b").energy]).toEqual([3, 4]);
  });

  it("doesn't wait for who is disconnected", () => {
    const t = first();
    t.drop("c").do("a", { type: "perk", perk: "dice" }).do("b", { type: "perk", perk: "dice" });
    expect(t.state.determination).toBeNull();
    expect(t.survivor("c").perk).toBe("energy");
  });
});

describe("watch of who died", () => {
  const died = () => {
    const t = table("radio", 3);
    Object.assign(t.survivor("c"), { status: "dead", health: 0 });
    return t;
  };

  it("makes noise anywhere, in the turn of anybody, once per round", () => {
    const t = died();
    expect(t.view("c").watch).toEqual({ blocked: null, peeked: null });
    expect(t.view("a").watch).toBeNull();
    t.do("c", { type: "watch", place: "plaza" });
    expect(t.state.noise.plaza).toBe(2);
    expect(t.state.turn).toBe("a");
    t.refuse("c", { type: "peek" });
    t.refuse("a", { type: "watch", place: "plaza" });
    t.endRound();
    expect(t.view("c").watch?.blocked).toBeNull();
  });

  it("looks at the next event, that nobody else sees", () => {
    const t = died();
    t.state.eventDeck = ["fog", "rain"];
    t.do("c", { type: "peek" });
    expect(t.view("c").watch?.peeked).toBe("fog");
    expect(JSON.stringify([t.host(), t.view("a")])).not.toContain("fog");
    t.endRound();
    expect(t.state.event?.id).toBe("fog");
    expect(t.view("c").watch?.peeked).toBeNull();
  });
});

describe("playing for who is disconnected", () => {
  /** c dropped in round 1 and two whole rounds went by. */
  const away = () => {
    const t = table("radio", 3).drop("c");
    for (let round = 1; round <= 3; round++) {
      expect(t.view("a").takeovers).toEqual([]);
      t.turn("a").do("a", { type: "end_turn" }).do("b", { type: "end_turn" });
      if (t.state.turn === "c") t.timeout();
      t.horde().quiet();
    }
    expect(t.state.round).toBe(4);
    return t;
  };

  it("is offered to who is here the longest, after two whole rounds", () => {
    const t = away();
    expect([t.view("a").takeovers, t.view("b").takeovers]).toEqual([["c"], []]);
    t.act("b", { type: "takeover", targetId: "c", accept: true });
    expect(t.state.controls).toEqual({});
    t.do("a", { type: "takeover", targetId: "c", accept: false });
    expect([t.view("a").takeovers, t.view("b").takeovers]).toEqual([[], ["c"]]);
    const other = away();
    other.drop("a").reconnect("a");
    expect([other.view("a").takeovers, other.view("b").takeovers]).toEqual([[], ["c"]]);
  });

  it("gives the turns of the other to that phone, until the owner is back", () => {
    const t = away();
    t.do("a", { type: "takeover", targetId: "c", accept: true });
    expect(t.host().survivors[2]).toMatchObject({ controlledBy: "a" });
    t.do("a", { type: "end_turn" }).do("b", { type: "end_turn" });
    expect(t.state.turn).toBe("c");
    expect(t.view("a")).toMatchObject({ actingAs: "c" });
    expect(t.view("a").actions).not.toBeNull();
    const { energy } = t.survivor("a");
    expect(t.act("a", { type: "shout" }).ok).toBe(true);
    expect(t.survivor("a").energy).toBe(energy);
    expect(t.survivor("c").energy).toBe(2);
    // The turn no longer runs out by itself.
    t.wait(60_000);
    expect(t.state.turn).toBe("c");
    t.reconnect("c");
    expect(t.act("a", { type: "shout" }).ok).toBe(false);
    expect(t.act("c", { type: "shout" }).ok).toBe(true);
  });

  it("ends when the one who plays for them drops too", () => {
    const t = away();
    t.do("a", { type: "takeover", targetId: "c", accept: true }).drop("a");
    expect(t.state.controls).toEqual({});
    expect(t.view("b").takeovers).toEqual(["c"]);
  });
});
