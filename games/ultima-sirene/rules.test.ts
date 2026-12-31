/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { describe, expect, it } from "vitest";
import {
  ABSENT_SKIP_MS,
  DICE_SHOW_MS,
  FIST_ID,
  GROUPS_BY_PLAYERS,
  DANGERS,
  ITEM_DECK,
  ZOMBIE_CARDS,
} from "./constants";
import { gatePlaces, MAPS } from "./map";
import { applyHostInput } from "./rules";
import { BANDSTAND, CENTER, WEST, Table } from "./test-helpers";

/** Two survivors in the square, with the whole city empty. */
const inSquare = (players = 2) => {
  const t = new Table(players).start().kitted().quiet();
  for (const s of t.state.survivors) s.place = CENTER;
  return t;
};

describe("setup", () => {
  it("puts everybody at a gate on the border, without items, the piles shuffled and every house unopened", () => {
    const t = new Table(3).start();
    const { gate } = t.state;
    expect(gatePlaces(MAPS.grid)).toContain(gate);
    expect(t.state.survivors.map((s) => s.place)).toEqual([gate, gate, gate]);
    expect(t.state.survivors.map((s) => [s.items, s.energy])).toEqual(Array(3).fill([[], 3]));
    expect(t.state.entrances).toEqual(MAPS.grid.entrances);
    expect(t.state.zombies).toEqual([]);
    expect(t.state.doors).toHaveLength(12);
    expect(t.state.groups).toHaveLength(GROUPS_BY_PLAYERS[3]!);
    const total = (counts: number[]) => counts.reduce((sum, n) => sum + n, 0);
    expect(t.host().decks).toEqual({
      items: total(Object.values(ITEM_DECK)),
      zombies: total(Object.values(ZOMBIE_CARDS).map((c) => c.copies)),
    });
    expect([...t.host().unexplored].sort()).toEqual([
      "gas",
      "hospital",
      "market",
      "police",
      "radio",
      "school",
    ]);
  });
});

describe("doors", () => {
  it("opens (with noise), closes keeping the damage and reinforces with planks", () => {
    const t = new Table().start().kitted().quiet();
    const door = t.door(CENTER, "school");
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
    const t = new Table().start().kitted().quiet();
    t.item("a", "crowbar");
    t.do("a", { type: "open", door: t.door(CENTER, "school").id });
    expect(t.state.noise.school).toBeUndefined();
  });

  it("can't be closed with a zombie on either side", () => {
    const t = new Table().start().kitted().quiet();
    const door = t.door(CENTER, "school", "open");
    t.zombie("walker", CENTER);
    expect(t.refuse("a", { type: "close", door: door.id })).toBe("Há zumbis junto à porta");
  });
});

describe("search and items", () => {
  it("searches each place once, also in later rounds, and leaves items for the others", () => {
    const t = new Table().start().kitted().quiet();
    t.do("a", { type: "search" });
    expect(t.survivor("a").items).toHaveLength(3);
    expect(t.refuse("a", { type: "search" })).toBe("Você já vasculhou este lugar");
    t.do("b", { type: "search" });
    expect(t.survivor("b").items).toHaveLength(3);
    t.quiet().endRound();
    expect(t.state.round).toBe(2);
    expect(t.refuse("a", { type: "search" })).toBe("Você já vasculhou este lugar");
  });

  it("searches more than once in a turn, in different places", () => {
    const t = new Table().start().kitted().quiet();
    t.do("a", { type: "search" }).put("a", WEST).do("a", { type: "search" });
    expect(t.survivor("a").items).toHaveLength(4);
    expect(t.host().survivors[0]?.searched).toEqual(["school", WEST]);
  });

  it("can't search with zombies there", () => {
    const t = new Table().start().kitted().quiet();
    t.zombie("walker", "school");
    expect(t.refuse("b", { type: "search" })).toBe("Há zumbis aqui");
  });

  it("shows two with a flashlight and returns the other to the bottom, only to its owner", () => {
    const t = new Table().start().kitted().quiet();
    t.item("a", "flashlight");
    const [first, second] = t.pile("knife", "axe");
    t.do("a", { type: "search" });
    expect(t.view("a").pending).toEqual({ type: "search", options: [first, second] });
    expect(t.view("b").pending).toBeNull();
    expect(t.events("searched").at(-1)?.items).toEqual(["knife", "axe"]);
    expect(JSON.stringify(t.host())).not.toContain(`"id":${second!.id},`);
    t.refuse("a", { type: "drop", item: t.held("a", "pipe").id });
    t.refuse("a", { type: "end_turn" });
    t.do("a", { type: "keep", item: second!.id });
    expect(t.survivor("a").items).toContain(second);
    expect(t.state.itemDeck.at(-1)).toBe(first);
  });

  it("makes who has too many items choose one to leave", () => {
    const t = new Table().start().kitted().quiet();
    for (const kind of ["knife", "axe", "bat"] as const) t.item("a", kind);
    t.pile("medkit");
    t.do("a", { type: "search" });
    expect(t.survivor("a").pending).toEqual({ type: "overflow" });
    expect(t.refuse("a", { type: "shout" })).toBe("Escolha um item primeiro");
    t.do("a", { type: "drop", item: t.held("a", "axe").id });
    expect(t.survivor("a").pending).toBeNull();
    expect(t.state.floor.school?.map((i) => i.kind)).toEqual(["axe"]);
  });

  it("solves the pending choice by itself when the turn is skipped", () => {
    const t = new Table().start().kitted().quiet();
    t.item("a", "flashlight");
    const size = t.state.itemDeck.length;
    t.do("a", { type: "search" });
    t.drop("a").wait(ABSENT_SKIP_MS);
    expect(t.survivor("a").pending).toBeNull();
    expect(t.state.itemDeck).toHaveLength(size - 1);
  });

  it("heals, reloads and drinks, never above the limits", () => {
    const t = inSquare();
    const bandage = t.held("a", "bandage");
    expect(t.refuse("a", { type: "use", item: bandage.id, targetId: "a" })).toBe(
      "Ninguém ferido aqui",
    );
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
    expect(t.survivor("a").energy).toBe(3);
  });

  it("burns everybody in the place with the molotov, the thrower too", () => {
    const t = inSquare();
    const armored = t.zombie("armored", CENTER);
    const molotov = t.item("a", "molotov");
    expect(t.view("a").actions?.uses.find((u) => u.item === molotov.id)?.places).toContainEqual({
      place: CENTER,
      atRisk: ["a", "b"],
    });
    t.do("a", { type: "use", item: molotov.id, place: CENTER });
    expect(t.state.zombies).not.toContain(armored);
    expect(t.state.survivors.map((s) => s.health)).toEqual([3, 3]);
    expect(t.state.noise[CENTER]).toBe(3);
    expect(t.survivor("a").stats).toMatchObject({ noise: 3, kills: 1 });
  });

  it("soaks damage with the vest until it breaks", () => {
    const t = inSquare();
    const vest = t.item("a", "vest");
    t.do("b", { type: "use", item: t.item("b", "molotov").id, place: CENTER });
    expect(t.survivor("a")).toMatchObject({ health: 6 });
    expect(t.survivor("a").items).not.toContain(vest);
  });
});

describe("cars", () => {
  /** WEST has a car; BANDSTAND is a street without one. */
  const street = () => new Table().start().quiet().put("a", WEST).put("b", BANDSTAND).turn("a");

  it("can be searched like a room, once", () => {
    const t = street();
    const [axe] = t.pile("axe");
    expect(t.view("a").actions?.search.blocked).toBeNull();
    t.do("a", { type: "search" });
    expect(t.survivor("a").items).toEqual([axe]);
    expect(t.state.noise[WEST]).toBe(1);
    expect(t.refuse("a", { type: "search" })).toBe("Você já vasculhou este lugar");
  });

  it("can't be searched with zombies there", () => {
    const t = street();
    t.zombie("walker", WEST);
    expect(t.refuse("a", { type: "search" })).toBe("Há zumbis aqui");
  });

  it("is what makes a street worth searching", () => {
    expect(street().refuse("b", { type: "search" })).toBe("Não há o que vasculhar aqui");
  });
});

describe("combat", () => {
  it("spills the hits from the target to the weakest and loses the excess of one hit", () => {
    const t = inSquare();
    const axe = t.item("a", "shotgun");
    t.put("b", "school");
    const strong = t.zombie("armored", CENTER);
    const weak = t.zombie("screamer", CENTER, { health: 1 });
    const walker = t.zombie("walker", CENTER);
    t.dice(6, 6, 6, 1).do("a", { type: "attack", item: axe.id, place: CENTER, target: strong.id });
    expect(t.state.zombies).toEqual([weak, walker]);
    expect(t.events("attacked")[0]).toMatchObject({
      kills: ["armored"],
      dice: [6, 6, 6, 1],
      friendly: [],
    });
  });

  it("hits an ally on each natural 1 of a shot, never with melee", () => {
    const t = inSquare();
    const zombie = t.zombie("colossus", CENTER);
    const pistol = t.item("a", "pistol");
    expect(
      t.view("a").actions?.attacks.find((a) => a.item === pistol.id)?.targets[0]?.atRisk,
    ).toEqual(["b"]);
    t.dice(1, 1).do("a", { type: "attack", item: pistol.id, place: CENTER, target: zombie.id });
    expect(t.survivor("b").health).toBe(4);
    t.dice(1, 1).do("a", {
      type: "attack",
      item: t.held("a", "pipe").id,
      place: CENTER,
      target: zombie.id,
    });
    expect(t.survivor("b").health).toBe(4);
    expect(pistol.charges).toBe(5);
  });

  it("reaches only by free passages and the rifle not the own place", () => {
    const t = inSquare();
    const rifle = t.item("a", "rifle");
    const here = t.zombie("walker", CENTER);
    const behind = t.zombie("walker", "school");
    expect(t.refuse("a", { type: "attack", item: rifle.id, place: CENTER, target: here.id })).toBe(
      "Nenhum zumbi ao alcance",
    );
    t.refuse("a", { type: "attack", item: rifle.id, place: "school", target: behind.id });
    t.door(CENTER, "school", "open");
    t.dice(3, 1).do("a", { type: "attack", item: rifle.id, place: "school", target: behind.id });
    expect(t.state.zombies).toEqual([here]);
  });
});

describe("offers", () => {
  it("moves the item only when accepted", () => {
    const t = inSquare();
    const item = t.held("a", "bandage");
    t.do("a", { type: "give", item: item.id, toId: "b" });
    expect(t.survivor("a").energy).toBe(2);
    expect(t.view("b").offersToMe[0]).toMatchObject({ fromId: "a", item });
    expect(t.view("a").myOffer).toMatchObject({ toId: "b" });
    t.do("b", { type: "answer", offer: t.state.offers[0]!.id, accept: true });
    expect(t.survivor("b").items).toContain(item);
    expect(t.survivor("a").items).not.toContain(item);
  });

  it.each([
    [
      "refused",
      (t: Table) => void t.do("b", { type: "answer", offer: t.state.offers[0]!.id, accept: false }),
    ],
    [
      "taken back",
      (t: Table) => void t.do("a", { type: "answer", offer: t.state.offers[0]!.id, accept: false }),
    ],
    ["sent to who disconnects", (t: Table) => void t.drop("b")],
    ["dropped", (t: Table) => void t.do("a", { type: "drop", item: t.held("a", "bandage").id })],
    [
      "left apart",
      (t: Table) =>
        void t.do("a", { type: "move", to: BANDSTAND }).put("a", CENTER).survivor("a").energy++,
    ],
  ])("gives the energy back when it is %s", (_, end) => {
    const t = inSquare();
    t.do("a", { type: "give", item: t.held("a", "bandage").id, toId: "b" });
    end(t);
    expect(t.state.offers).toEqual([]);
    expect(t.survivor("a").energy).toBe(3);
    expect(t.events("refused")).toHaveLength(1);
  });

  it("waits as long as needed, and only who receives may accept it", () => {
    const t = inSquare();
    t.do("a", { type: "give", item: t.held("a", "bandage").id, toId: "b" }).wait(3_600_000);
    expect(t.state.offers).toHaveLength(1);
    expect(t.state.turn).toBe("a");
    t.refuse("a", { type: "answer", offer: t.state.offers[0]!.id, accept: true });
    t.drop("b");
    expect(t.refuse("a", { type: "give", item: t.held("a", "bandage").id, toId: "b" })).toBe(
      "Está desconectado",
    );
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
    expect(t.state.floor[CENTER]?.map((i) => i.kind)).toEqual(["pipe", "bandage"]);
    expect(t.survivor("b").energy).toBe(3);
    expect(t.events("left")).toHaveLength(1);
  });

  it("ends the turn of who is gone after a while", () => {
    const t = inSquare()
      .drop("a")
      .wait(ABSENT_SKIP_MS - 1);
    expect(t.state.turn).toBe("a");
    t.wait(1);
    expect(t.state.turn).toBe("b");
  });

  it("has no time limit for who is connected", () => {
    const t = inSquare().wait(3_600_000);
    expect(t.state).toMatchObject({ turn: "a", round: 1, endsAt: null });
    expect(t.host()).toMatchObject({ remainingMs: null, limitMs: 0 });
  });

  it("skips who was already gone when the turn started, counting from the turn", () => {
    const t = inSquare()
      .drop("b")
      .wait(ABSENT_SKIP_MS * 2);
    t.do("a", { type: "end_turn" });
    t.wait(ABSENT_SKIP_MS - 1);
    expect(t.state.turn).toBe("b");
    t.wait(1);
    expect(t.state.round).toBe(2);
  });

  it("waits while nobody is connected and goes on when somebody is back", () => {
    const t = inSquare()
      .drop("a")
      .drop("b")
      .wait(ABSENT_SKIP_MS * 10);
    expect(t.state.turn).toBe("a");
    t.reconnect("b").wait(ABSENT_SKIP_MS - 1);
    expect(t.state.turn).toBe("a");
    t.wait(1);
    expect(t.state.turn).toBe("b");
  });

  it("passes the turn of who leaves", () => {
    const t = inSquare(3).leave("a");
    expect(t.state).toMatchObject({ turn: "b", turnOrder: ["b", "c"] });
  });
});

describe("order of the turns", () => {
  it("is decided by one die each, the ones who tie rolling again between them", () => {
    const t = new Table(4).toOrder();
    t.dice(3, 5, 3, 1);
    for (const id of ["a", "b", "c"]) t.do(id, { type: "roll" });
    expect(t.refuse("a", { type: "roll" })).toBe("Espere os outros dados");
    t.do("d", { type: "roll" });
    expect(t.state.order.waiting).toEqual(["a", "c"]);
    t.refuse("b", { type: "roll" });
    // Another tie, and the second number never passes who had a higher first one.
    t.dice(6, 6).do("a", { type: "roll" }).do("c", { type: "roll" });
    t.dice(2, 4).do("a", { type: "roll" }).do("c", { type: "roll" });
    expect(t.state.turnOrder).toEqual(["b", "c", "a", "d"]);
    t.timeout();
    expect(t.state).toMatchObject({ phase: "survivors", round: 1, turn: "b" });
  });

  it("rolls by itself for who doesn't, and goes on when somebody leaves", () => {
    const t = new Table(3).toOrder();
    t.dice(6, 5).do("a", { type: "roll" }).do("b", { type: "roll" });
    t.leave("c");
    expect(t.state.turnOrder).toEqual(["a", "b"]);
    const other = new Table(2).toOrder().dice(1, 2).timeout();
    expect(other.state.turnOrder).toEqual(["b", "a"]);
  });
});

describe("dice of the last attack", () => {
  it("make the horde wait until they are read", () => {
    const t = inSquare(1);
    t.zombie("walker", CENTER);
    const target = t.zombie("walker", CENTER);
    t.survivor("a").energy = 1;
    t.dice(6, 6).do("a", { type: "attack", item: t.held("a", "pipe").id, place: CENTER, target: target.id });
    expect(t.state).toMatchObject({ phase: "horde", hordeStep: null, endsAt: t.time + DICE_SHOW_MS });
    expect(t.events("bitten")).toHaveLength(0);
    t.timeout();
    expect(t.state.hordeStep === null && t.state.phase === "horde").toBe(false);
  });
});

describe("turns", () => {
  it("lets only one play at a time, and the horde comes after the last one", () => {
    const t = inSquare();
    expect(t.act("b", { type: "shout" })).toEqual({ ok: false, error: "Espere a sua vez" });
    expect(t.view("b").actions).toBeNull();
    t.do("a", { type: "end_turn" });
    expect(t.state.turn).toBe("b");
    expect(t.view("b").actions).not.toBeNull();
    t.do("b", { type: "end_turn" });
    expect(t.state).toMatchObject({ round: 2, turn: "a" });
  });

  it("end by themselves without energy, but not with a drink to go on", () => {
    const t = inSquare();
    for (let i = 0; i < 3; i++) t.do("a", { type: "shout" });
    expect(t.state.turn).toBe("b");
    const drink = t.item("b", "energy");
    for (let i = 0; i < 3; i++) t.do("b", { type: "shout" });
    expect(t.state.turn).toBe("b");
    t.do("b", { type: "use", item: drink.id });
    expect(t.survivor("b").energy).toBe(2);
  });

  it("pass when who has the turn falls", () => {
    const t = inSquare(3).put("b", WEST).put("c", WEST);
    t.survivor("a").health = 1;
    t.do("a", { type: "use", item: t.item("a", "molotov").id, place: CENTER });
    expect(t.survivor("a").status).toBe("down");
    expect(t.state.turn).toBe("b");
  });
});

describe("fists and levels", () => {
  it("lets who has no weapon punch with one weak die", () => {
    const t = new Table().start().quiet();
    for (const s of t.state.survivors) s.place = CENTER;
    const zombie = t.zombie("walker", CENTER);
    expect(t.view("a").actions?.attacks).toMatchObject([
      { item: FIST_ID, dice: 1, hits: 5, noise: 0 },
    ]);
    t.dice(4).do("a", { type: "attack", item: FIST_ID, place: CENTER, target: zombie.id });
    expect(t.state.zombies).toHaveLength(1);
    t.dice(5).do("a", { type: "attack", item: FIST_ID, place: CENTER, target: zombie.id });
    expect(t.state.zombies).toHaveLength(0);
    const other = t.zombie("walker", CENTER);
    t.item("b", "knife");
    t.refuse("b", { type: "attack", item: FIST_ID, place: CENTER, target: other.id });
  });

  it("gives one more action at once, and in every turn, from level 6 on", () => {
    const t = inSquare();
    t.survivor("a").level = DANGERS[1]!.from - 1;
    const zombie = t.zombie("walker", CENTER);
    t.dice(6, 6).do("a", {
      type: "attack",
      item: t.held("a", "pipe").id,
      place: CENTER,
      target: zombie.id,
    });
    expect(t.survivor("a").energy).toBe(3);
    expect(t.host()).toMatchObject({ hordeDanger: 2 });
    expect(t.events("leveled")).toMatchObject([{ playerId: "a", level: 6, danger: 2 }]);
    t.endRound();
    expect([t.survivor("a").energy, t.survivor("b").energy]).toEqual([4, 3]);
  });
});

describe("mission", () => {
  it("is chosen by the VIP or by the TV, with the map and the difficulty, only before the match", () => {
    const t = new Table();
    t.do("a", { type: "mission", mission: "radio" });
    expect(t.refuse("b", { type: "mission", mission: "radio" })).toBe("Só o VIP escolhe a partida");
    expect(applyHostInput(t.state, { type: "mission", mission: "bus" }).ok).toBe(true);
    t.do("a", { type: "map", map: "cross" }).do("a", { type: "difficulty", difficulty: "hard" });
    expect(t.host()).toMatchObject({ mission: "bus", map: "cross", difficulty: "hard", progress: { id: "bus" } });
    expect(t.state.entrances).toEqual(MAPS.cross.entrances);
    expect(t.host().places).toHaveLength(MAPS.cross.layout.places.length);
    expect(applyHostInput(t.state, { type: "start" }).ok).toBe(false);
    t.toOrder();
    expect(applyHostInput(t.state, { type: "mission", mission: "radio" }).ok).toBe(false);
  });
});

describe("steps of the setup", () => {
  it("opens one list at a time for everybody, and choosing closes it", () => {
    const t = new Table();
    t.do("a", { type: "menu", menu: "mission" });
    expect(t.host().setup).toEqual({ step: "match", menu: "mission" });
    expect(t.refuse("b", { type: "menu", menu: "map" })).toBe("Só o VIP escolhe a partida");
    expect(applyHostInput(t.state, { type: "menu", menu: "map" }).ok).toBe(true);
    t.do("a", { type: "map", map: "cross" });
    expect(t.host()).toMatchObject({ map: "cross", setup: { step: "match", menu: null } });
    t.do("a", { type: "menu", menu: "difficulty" }).do("a", { type: "menu", menu: null });
    expect(t.host().setup.menu).toBeNull();
  });

  it("goes to the characters only after the match, and back without losing the picks", () => {
    const t = new Table();
    expect(t.refuse("a", { type: "character", character: "dara" })).toBe("Primeiro a missão e o mapa");
    expect(t.refuse("a", { type: "start" })).toBe("Primeiro escolham os sobreviventes");
    expect(t.refuse("b", { type: "setup_step", step: "characters" })).toBe("Só o VIP escolhe a partida");
    t.do("a", { type: "menu", menu: "map" }).do("a", { type: "setup_step", step: "characters" });
    expect(t.host().setup).toEqual({ step: "characters", menu: null });
    t.do("b", { type: "character", character: "dara" });
    t.refuse("a", { type: "map", map: "cross" });
    t.do("a", { type: "setup_step", step: "match" }).do("a", { type: "map", map: "cross" });
    expect(t.state.picks[1]?.character).toBe("dara");
  });
});

describe("views", () => {
  it("never show the pile and give actions only to who can act", () => {
    const t = new Table().start();
    expect(JSON.stringify(t.host())).not.toContain("chainsaw");
    expect(t.view("a").actions).not.toBeNull();
    expect(t.view("late")).toMatchObject({ spectator: true, actions: null });
    t.ready();
    expect(t.view("a").actions).toBeNull();
  });
});
