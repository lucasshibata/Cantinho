/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import { ABSENT_READY_MS, OFFER_MS, SURVIVORS_MS } from "./constants";
import { Table } from "./test-helpers";

/** Two survivors in the square, with the whole city empty. */
const inSquare = (players = 2) => {
  const t = new Table(players).start().quiet();
  for (const s of t.state.survivors) s.place = "center";
  return t;
};

describe("setup", () => {
  it("puts everybody in the school with the starting items and a sleeper in each building", () => {
    const t = new Table(3).start();
    expect(t.state.survivors.map((s) => s.place)).toEqual(["school", "school", "school"]);
    expect(t.survivor("a").items.map((i) => i.kind)).toEqual(["pipe", "bandage"]);
    expect(t.state.zombies.map((z) => [z.kind, z.dormant])).toEqual(Array(5).fill(["walker", true]));
    expect(t.state.doors).toHaveLength(12);
    expect(t.state.groups).toHaveLength(3);
    const stock = Object.fromEntries(t.host().places.map((p) => [p.id, p.stock]));
    expect(stock).toMatchObject({ school: 7, classroom: 7, storage: 7, center: 0, plaza: 0 });
  });
});

describe("doors", () => {
  it("opens (with noise), closes keeping the damage and reinforces with planks", () => {
    const t = new Table().start().quiet();
    const door = t.door("center", "school");
    door.hp = 2;
    t.do("b", { type: "reinforce", door: door.id });
    expect(door).toMatchObject({ state: "reinforced", hp: 6 });
    t.refuse("b", { type: "reinforce", door: door.id });
    t.do("a", { type: "open", door: door.id });
    expect(door).toMatchObject({ state: "open", hp: 3 });
    expect(t.state.noise.school).toBe(2);
    door.hp = 1;
    t.do("a", { type: "close", door: door.id });
    expect(door).toMatchObject({ state: "closed", hp: 1 });
  });

  it("opens without noise with a crowbar", () => {
    const t = new Table().start().quiet();
    t.item("a", "crowbar");
    t.do("a", { type: "open", door: t.door("center", "school").id });
    expect(t.state.noise.school).toBeUndefined();
  });

  it("can't be closed with a zombie on either side, asleep or not", () => {
    const t = new Table().start().quiet();
    const door = t.door("center", "school", "open");
    t.zombie("walker", "center", { dormant: true });
    expect(t.refuse("a", { type: "close", door: door.id })).toBe("Há zumbis junto à porta");
  });
});

describe("search and items", () => {
  it("searches once per round, only in a building without zombies", () => {
    const t = new Table().start().quiet();
    t.do("a", { type: "search" });
    expect(t.survivor("a").items).toHaveLength(3);
    expect(t.refuse("a", { type: "search" })).toBe("Você já vasculhou nesta rodada");
    t.zombie("walker", "school");
    expect(t.refuse("b", { type: "search" })).toBe("Há zumbis aqui");
  });

  it("shows two with a flashlight and returns the other to the bottom, only to its owner", () => {
    const t = new Table().start().quiet();
    t.item("a", "flashlight");
    const [first, second] = t.state.stock.school;
    t.do("a", { type: "search" });
    expect(t.view("a").pending).toEqual({ type: "search", place: "school", building: "school", options: [first, second] });
    expect(t.view("b").pending).toBeNull();
    expect(JSON.stringify(t.host())).not.toContain(`"id":${second!.id},`);
    t.refuse("a", { type: "drop", item: t.held("a", "pipe").id });
    t.refuse("a", { type: "ready", ready: true });
    t.do("a", { type: "keep", item: second!.id });
    expect(t.survivor("a").items).toContain(second);
    expect(t.state.stock.school.at(-1)).toBe(first);
  });

  it("makes who has too many items choose one to leave", () => {
    const t = new Table().start().quiet();
    for (const kind of ["knife", "axe", "bat"] as const) t.item("a", kind);
    t.do("a", { type: "search" });
    expect(t.survivor("a").pending).toEqual({ type: "overflow" });
    expect(t.refuse("a", { type: "shout" })).toBe("Escolha um item primeiro");
    t.do("a", { type: "drop", item: t.held("a", "axe").id });
    expect(t.survivor("a").pending).toBeNull();
    expect(t.state.floor.school?.map((i) => i.kind)).toEqual(["axe"]);
  });

  it("solves the pending choice by itself when the horde starts", () => {
    const t = new Table().start().quiet();
    t.item("a", "flashlight");
    const size = t.state.stock.school.length;
    t.do("a", { type: "search" });
    t.wait(SURVIVORS_MS);
    expect(t.survivor("a").pending).toBeNull();
    expect(t.state.stock.school).toHaveLength(size - 1);
  });

  it("heals, reloads and drinks, never above the limits", () => {
    const t = inSquare();
    const bandage = t.held("a", "bandage");
    expect(t.refuse("a", { type: "use", item: bandage.id, targetId: "a" })).toBe("Ninguém ferido aqui");
    t.survivor("b").health = 5;
    t.do("a", { type: "use", item: bandage.id, targetId: "b" });
    expect(t.survivor("b").health).toBe(6);
    const pistol = t.item("a", "pistol");
    const ammo = t.item("a", "ammo");
    t.refuse("a", { type: "use", item: ammo.id, weapon: pistol.id });
    pistol.charges = 1;
    t.do("a", { type: "use", item: ammo.id, weapon: pistol.id });
    expect(pistol.charges).toBe(6);
    t.do("a", { type: "use", item: t.item("a", "energy").id });
    expect(t.survivor("a").energy).toBe(4);
  });

  it("burns everybody in the place with the molotov, the thrower too", () => {
    const t = inSquare();
    const armored = t.zombie("armored", "center");
    const molotov = t.item("a", "molotov");
    expect(t.view("a").actions?.uses.find((u) => u.item === molotov.id)?.places).toContainEqual({
      place: "center",
      atRisk: ["a", "b"],
    });
    t.do("a", { type: "use", item: molotov.id, place: "center" });
    expect(t.state.zombies).not.toContain(armored);
    expect(t.state.survivors.map((s) => s.health)).toEqual([3, 3]);
    expect(t.state.noise.center).toBe(3);
    expect(t.survivor("a").stats).toMatchObject({ noise: 3, kills: 1 });
  });

  it("soaks damage with the vest until it breaks", () => {
    const t = inSquare();
    const vest = t.item("a", "vest");
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: "center" });
    expect(t.survivor("a")).toMatchObject({ health: 6 });
    expect(t.survivor("a").items).not.toContain(vest);
  });
});

describe("combat", () => {
  it("spills the hits from the target to the weakest and loses the excess of one hit", () => {
    const t = inSquare();
    const axe = t.item("a", "shotgun");
    t.put("b", "school");
    const strong = t.zombie("armored", "center");
    const weak = t.zombie("screamer", "center", { health: 1 });
    const walker = t.zombie("walker", "center");
    t.dice(6, 6, 6, 1).do("a", { type: "attack", item: axe.id, place: "center", target: strong.id });
    expect(t.state.zombies).toEqual([weak, walker]);
    expect(t.events("attacked")[0]).toMatchObject({ kills: ["armored"], dice: [6, 6, 6, 1], friendly: [] });
  });

  it("hits an ally on each natural 1 of a shot, never with melee", () => {
    const t = inSquare();
    const zombie = t.zombie("colossus", "center");
    const pistol = t.item("a", "pistol");
    expect(t.view("a").actions?.attacks.find((a) => a.item === pistol.id)?.targets[0]?.atRisk).toEqual(["b"]);
    t.dice(1, 1).do("a", { type: "attack", item: pistol.id, place: "center", target: zombie.id });
    expect(t.survivor("b").health).toBe(4);
    t.dice(1, 1).do("a", { type: "attack", item: t.held("a", "pipe").id, place: "center", target: zombie.id });
    expect(t.survivor("b").health).toBe(4);
    expect(pistol.charges).toBe(5);
  });

  it("reaches only by free passages and the rifle not the own place", () => {
    const t = inSquare();
    const rifle = t.item("a", "rifle");
    const here = t.zombie("walker", "center");
    const behind = t.zombie("walker", "school");
    expect(t.refuse("a", { type: "attack", item: rifle.id, place: "center", target: here.id })).toBe(
      "Nenhum zumbi ao alcance",
    );
    t.refuse("a", { type: "attack", item: rifle.id, place: "school", target: behind.id });
    t.door("center", "school", "open");
    t.dice(3, 1).do("a", { type: "attack", item: rifle.id, place: "school", target: behind.id });
    expect(t.state.zombies).toEqual([here]);
  });
});

describe("offers", () => {
  it("moves the item only when accepted", () => {
    const t = inSquare();
    const item = t.held("a", "bandage");
    t.do("a", { type: "give", item: item.id, toId: "b" });
    expect(t.survivor("a").energy).toBe(3);
    expect(t.view("b").offersToMe[0]).toMatchObject({ fromId: "a", item, remainingMs: OFFER_MS });
    expect(t.view("a").myOffer).toMatchObject({ toId: "b" });
    t.do("b", { type: "ready", ready: true });
    t.do("b", { type: "answer", offer: t.state.offers[0]!.id, accept: true });
    expect(t.survivor("b").items).toContain(item);
    expect(t.survivor("a").items).not.toContain(item);
  });

  it.each([
    ["refused", (t: Table) => void t.do("b", { type: "answer", offer: t.state.offers[0]!.id, accept: false })],
    ["timed out", (t: Table) => void t.wait(OFFER_MS)],
    ["dropped", (t: Table) => void t.do("a", { type: "drop", item: t.held("a", "bandage").id })],
    ["left apart", (t: Table) => void t.put("b", "bandstand").do("b", { type: "move", to: "center" }).put("b", "school").do("a", { type: "ready", ready: false })],
  ])("gives the energy back when it is %s", (_, end) => {
    const t = inSquare();
    t.do("a", { type: "give", item: t.held("a", "bandage").id, toId: "b" });
    end(t);
    expect(t.state.offers).toEqual([]);
    expect(t.survivor("a").energy).toBe(4);
    expect(t.events("refused")).toHaveLength(1);
  });

  it("is only one at a time, to who has room", () => {
    const t = inSquare(3);
    for (const kind of ["knife", "axe", "bat"] as const) t.item("c", kind);
    const item = t.held("a", "bandage");
    expect(t.refuse("a", { type: "give", item: item.id, toId: "c" })).toBe("Mochila cheia");
    t.do("a", { type: "give", item: item.id, toId: "b" });
    t.refuse("a", { type: "give", item: t.held("a", "pipe").id, toId: "b" });
  });
});

describe("leaving and absence", () => {
  it("leaves everything on the floor and takes the survivor off the map", () => {
    const t = inSquare(3);
    t.do("b", { type: "give", item: t.held("b", "planks").id, toId: "a" });
    t.leave("a");
    expect(t.state.survivors.map((s) => s.playerId)).toEqual(["b", "c"]);
    expect(t.state.floor.center?.map((i) => i.kind)).toEqual(["pipe", "bandage"]);
    expect(t.survivor("b").energy).toBe(4);
    expect(t.events("left")).toHaveLength(1);
  });

  it("counts who is gone as ready after a while", () => {
    const t = inSquare();
    t.do("a", { type: "ready", ready: true }).drop("b").wait(ABSENT_READY_MS - 1);
    expect(t.state.round).toBe(1);
    t.wait(1);
    expect(t.state.round).toBe(2);
  });

  it("does not wait for who was already gone when the phase started", () => {
    const t = new Table(2).start().quiet();
    t.survivor("a").status = "dead";
    t.drop("b").wait(SURVIVORS_MS / 2);
    expect(t.state.round).toBeGreaterThan(2);
  });

  it("only lets the clock end the phase when nobody is connected", () => {
    const t = inSquare();
    t.drop("a").drop("b").wait(SURVIVORS_MS - 1);
    expect(t.state.round).toBe(1);
    t.wait(1);
    expect(t.state.round).toBe(2);
  });

  it("lets a ready player go back, but not act while ready", () => {
    const t = inSquare();
    t.do("a", { type: "ready", ready: true });
    expect(t.refuse("a", { type: "shout" })).toBe("Desmarque Pronto antes de agir");
    t.do("a", { type: "ready", ready: false }).do("a", { type: "shout" });
  });
});

describe("views", () => {
  it("never show the stock and give actions only to who can act", () => {
    const t = new Table().start();
    expect(JSON.stringify(t.host())).not.toContain("chainsaw");
    expect(t.view("a").actions).not.toBeNull();
    expect(t.view("late")).toMatchObject({ spectator: true, actions: null });
    t.ready();
    expect(t.view("a").actions).toBeNull();
  });
});
