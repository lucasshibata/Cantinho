/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
/** The abilities of the characters, the two piles of cards and the houses. */
import { describe, expect, it } from "vitest";
import { ITEM_DECK, ZOMBIE_CARDS, type CharacterId, type ItemKind } from "./constants";
import { BANDSTAND, CENTER, FLOWERS, Table } from "./test-helpers";

/** "a" as the character, both in the square of an empty city. */
const as = (character: CharacterId) => {
  const t = new Table(2).start().quiet();
  t.survivor("a").character = character;
  t.survivor("b").character = character === "ramiro" ? "lucia" : "ramiro";
  for (const s of t.state.survivors) s.place = CENTER;
  return t;
};

describe("abilities", () => {
  it("Íris heals one more and revives for one less", () => {
    const t = as("iris");
    t.survivor("b").health = 1;
    t.do("a", { type: "use", item: t.item("a", "bandage").id, targetId: "b" });
    expect(t.survivor("b").health).toBe(4);
    Object.assign(t.survivor("b"), { status: "down", health: 0, downRound: 1, falls: 1 });
    t.survivor("a").energy = 1;
    expect(t.turn("a").view("a").actions?.revives[0]).toMatchObject({ energy: 1, blocked: null });
    t.do("a", { type: "revive", targetId: "b" });
  });

  it("Tonho reinforces two doors with one card, the half used one first", () => {
    const t = as("tonho");
    const planks = t.item("a", "planks");
    t.do("a", { type: "reinforce", door: t.door(CENTER, "school").id });
    expect(planks.charges).toBe(1);
    expect(t.survivor("a").items).toContain(planks);
    const fresh = t.item("a", "planks");
    t.put("a", FLOWERS).do("a", { type: "reinforce", door: t.door("ward", FLOWERS).id });
    expect(t.survivor("a").items).toEqual([fresh]);
    expect(t.state.itemDiscard).toEqual(["planks"]);
  });

  it("lets anybody finish a half used card of planks", () => {
    const t = as("iris");
    t.item("a", "planks").charges = 1;
    t.do("a", { type: "reinforce", door: t.door(CENTER, "school").id });
    expect(t.survivor("a").items).toEqual([]);
  });

  it("Dara moves once per round for free, but still pays to get away", () => {
    const t = as("dara");
    t.zombie("walker", CENTER);
    t.do("a", { type: "move", to: BANDSTAND });
    expect(t.survivor("a")).toMatchObject({ energy: 2, movedFree: true });
    t.do("a", { type: "move", to: CENTER });
    expect(t.survivor("a").energy).toBe(1);
    const free = as("dara");
    free.survivor("a").energy = 0;
    free.do("a", { type: "move", to: BANDSTAND });
    expect(free.state.turn).toBe("b");
    free.endRound();
    expect(free.survivor("a").movedFree).toBe(false);
  });

  it("Ramiro rolls one more die hand to hand, fists included", () => {
    const t = as("ramiro");
    t.zombie("colossus", CENTER);
    expect(t.turn("a").view("a").actions?.attacks[0]?.dice).toBe(2);
    t.item("a", "pipe");
    t.item("a", "pistol");
    const actions = t.view("a").actions!;
    expect(actions.attacks.map((a) => a.dice)).toEqual([3, 2]);
    t.do("a", {
      type: "attack",
      item: t.held("a", "pipe").id,
      place: CENTER,
      target: t.state.zombies[0]!.id,
    });
    expect(t.events("attacked")[0]?.dice).toHaveLength(3);
  });

  it("Lúcia searches without noise", () => {
    const t = as("lucia").put("a", "school");
    expect(t.turn("a").view("a").actions?.search.noise).toBe(0);
    t.do("a", { type: "search" });
    expect(t.state.noise.school).toBeUndefined();
  });

  it("Caíque makes noise up to three steps away, through doors, free and once per round", () => {
    const t = as("caique");
    const decoy = t.turn("a").view("a").actions!.decoy!;
    expect(decoy).toMatchObject({ energy: 0, noise: 3, blocked: null });
    expect(decoy.places).toContain(CENTER);
    expect(decoy.places).toContain("school");
    const far = t.state.layout.places.find((p) => !decoy.places.includes(p))!;
    expect(t.refuse("a", { type: "decoy", place: far })).toBe("Longe demais");
    t.do("a", { type: "decoy", place: "school" });
    expect(t.state.noise.school).toBe(3);
    expect(t.survivor("a")).toMatchObject({ energy: 3, noise: 0, decoyed: true });
    expect(t.events("decoy")).toHaveLength(1);
    expect(t.refuse("a", { type: "decoy", place: "school" })).toBe("Você já usou nesta rodada");
    expect(t.view("b").actions).toBeNull();
    t.endRound();
    expect(t.survivor("a").decoyed).toBe(false);
  });

  it("is only for its owner", () => {
    const t = as("iris");
    expect(t.turn("a").view("a").actions?.decoy).toBeNull();
    t.refuse("a", { type: "decoy", place: CENTER });
  });
});

const inPlay = (t: Table): number =>
  t.state.itemDeck.length +
  t.state.itemDiscard.length +
  t.state.survivors.flatMap((s) => s.items).length;

describe("pile of items", () => {
  const total = Object.values(ITEM_DECK).reduce((sum, n) => sum + n, 0);

  it("has the cards of the game and gives the top one", () => {
    const t = new Table(2).start().quiet().put("a", "school");
    expect(inPlay(t)).toBe(total);
    const top = t.state.itemDeck[0]!;
    t.do("a", { type: "search" });
    expect(t.survivor("a").items).toEqual([top]);
    expect(t.events("searched").at(-1)?.items).toEqual([top.kind]);
    expect(t.host().decks.items).toBe(total - 1);
  });

  it("shuffles what was used up into a new pile when it ends", () => {
    const t = new Table(2).start().quiet().put("a", "school");
    const used: ItemKind[] = ["bandage", "molotov"];
    t.state.itemDeck = [];
    t.state.itemDiscard = [...used];
    t.do("a", { type: "search" });
    expect(t.state.itemDiscard).toEqual([]);
    expect([...t.state.itemDeck, ...t.survivor("a").items].map((i) => i.kind).sort()).toEqual(used);
  });

  it("blocks the search when both are empty", () => {
    const t = new Table(2).start().quiet().put("a", "school");
    t.state.itemDeck = [];
    expect(t.refuse("a", { type: "search" })).toBe("O monte de itens acabou");
  });

  it("gives the only card left to who has the flashlight", () => {
    const t = new Table(2).start().quiet().put("a", "school");
    t.item("a", "flashlight");
    t.state.itemDeck = [];
    t.state.itemDiscard = ["axe"];
    t.do("a", { type: "search" });
    expect(t.survivor("a").pending).toBeNull();
    expect(t.held("a", "axe")).toBeDefined();
  });

  it("gets back the choice of who leaves and discards what is used up, vest included", () => {
    const t = new Table(3).start().quiet().put("a", "school");
    t.item("a", "flashlight");
    t.do("a", { type: "search" });
    const size = t.state.itemDeck.length;
    t.leave("a");
    expect(t.state.itemDeck).toHaveLength(size + 2);
    const vest = t.item("b", "vest");
    vest.charges = 1;
    t.put("b", CENTER).put("c", CENTER);
    t.do("c", { type: "use", item: t.item("c", "molotov").id, place: CENTER });
    expect(t.state.itemDiscard).toEqual(["molotov", "vest"]);
  });
});

describe("pile of zombies and houses", () => {
  const total = Object.values(ZOMBIE_CARDS).reduce((sum, c) => sum + c.copies, 0);

  it("draws one card per room the first time a house is opened, the room of the door first", () => {
    const t = new Table(2).start().put("a", CENTER);
    t.state.groups = [];
    t.cards("pair", "silence").do("a", { type: "open", door: t.door(CENTER, "school").id });
    expect(t.state.log.slice(-3)).toMatchObject([
      { type: "door" },
      {
        type: "zombie_card",
        reason: "house",
        playerId: "a",
        place: "school",
        card: "pair",
        zombies: { walker: 1 },
      },
      { type: "zombie_card", reason: "house", place: "classroom", card: "silence", zombies: {} },
    ]);
    expect(t.state.zombies.map((z) => z.place)).toEqual(["school"]);
    expect(t.host().unexplored).not.toContain("school");
    t.state.zombies = [];
    t.do("a", { type: "close", door: t.door(CENTER, "school").id });
    t.do("a", { type: "open", door: t.door(CENTER, "school").id });
    expect(t.events("zombie_card")).toHaveLength(2);
  });

  it("tells about an empty house too", () => {
    const t = new Table(2).start().put("a", CENTER);
    t.cards("silence", "silence").do("a", { type: "open", door: t.door(CENTER, "school").id });
    expect(t.state.zombies).toEqual([]);
    expect(t.events("zombie_card")).toMatchObject([
      { card: "silence", zombies: {} },
      { card: "silence", zombies: {} },
    ]);
  });

  it("draws when somebody enters by a door the zombies destroyed, not when they destroy it", () => {
    const t = new Table(2).start().put("a", CENTER).put("b", CENTER);
    t.state.groups = [];
    const door = t.door(CENTER, "school");
    Object.assign(door, { state: "destroyed", hp: 0 });
    expect(t.state.unexplored).toContain("school");
    t.cards("pair", "pair").do("a", { type: "move", to: "school" });
    expect(t.state.log.slice(-3)).toMatchObject([
      { type: "moved" },
      { type: "zombie_card", reason: "house", place: "school", zombies: { walker: 1 } },
      { type: "zombie_card", reason: "house", place: "classroom", zombies: { walker: 1 } },
    ]);
  });

  it("shuffles the discard back when the pile ends", () => {
    const t = new Table(2).start().put("a", CENTER);
    t.state.zombieDiscard = t.state.zombieDeck.splice(0);
    t.do("a", { type: "open", door: t.door(CENTER, "school").id });
    expect(t.state.zombieDeck).toHaveLength(total - 2);
    expect(t.state.zombieDiscard).toHaveLength(2);
  });
});
