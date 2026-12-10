import { describe, expect, it } from "vitest";
import {
  ALL_CARDS,
  CLASSES,
  CURSES,
  DUNGEON_CARDS,
  ITEMS,
  LEVEL_UPS,
  MODIFIERS,
  MONSTERS,
  POTIONS,
  RACES,
  TREASURE_CARDS,
  WANDERING,
  getCard,
  hasCard,
} from "./cards";
import type { Effect, Requirement } from "./types";

const classIds = new Set(CLASSES.map((c) => c.id));
const raceIds = new Set(RACES.map((r) => r.id));

function checkRequirement(req: Requirement): void {
  if ("classId" in req) expect(classIds.has(req.classId), req.classId).toBe(true);
  else expect(raceIds.has(req.raceId), req.raceId).toBe(true);
}

function checkEffect(effect: Effect): void {
  switch (effect.type) {
    case "lose_levels":
    case "gain_levels":
      expect(Number.isInteger(effect.value) && effect.value >= 1).toBe(true);
      break;
    case "discard_hand":
      expect(effect.count === "all" || (Number.isInteger(effect.count) && effect.count >= 1)).toBe(true);
      break;
    case "draw":
      expect([1, 2, 3]).toContain(effect.count);
      expect(["dungeon", "treasure"]).toContain(effect.deck);
      break;
    case "combat_bonus":
    case "flee_bonus":
      expect(Number.isInteger(effect.value) && effect.value !== 0).toBe(true);
      break;
    default:
      break;
  }
}

describe("card data", () => {
  it("has unique ids and names, kebab-case ASCII ids", () => {
    const ids = ALL_CARDS.map((c) => c.id);
    const names = ALL_CARDS.map((c) => c.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("keeps deck and kind consistent per array", () => {
    const groups: [readonly { deck: string; kind: string }[], string, string][] = [
      [MONSTERS, "dungeon", "monster"],
      [CURSES, "dungeon", "curse"],
      [MODIFIERS, "dungeon", "modifier"],
      [CLASSES, "dungeon", "class"],
      [RACES, "dungeon", "race"],
      [WANDERING, "dungeon", "wandering"],
      [ITEMS, "treasure", "item"],
      [POTIONS, "treasure", "potion"],
      [LEVEL_UPS, "treasure", "level_up"],
    ];
    for (const [cards, deck, kind] of groups) {
      for (const card of cards) {
        expect(card.deck).toBe(deck);
        expect(card.kind).toBe(kind);
      }
    }
    expect(DUNGEON_CARDS.every((c) => c.deck === "dungeon")).toBe(true);
    expect(TREASURE_CARDS.every((c) => c.deck === "treasure")).toBe(true);
    expect(ALL_CARDS.length).toBe(DUNGEON_CARDS.length + TREASURE_CARDS.length);
  });

  it("has the expected counts", () => {
    expect(MONSTERS.length).toBe(30);
    expect(CURSES.length).toBe(10);
    expect(MODIFIERS.length).toBe(10);
    expect(CLASSES.length).toBe(4);
    expect(RACES.length).toBe(4);
    expect(WANDERING.length).toBe(3);
    expect(DUNGEON_CARDS.length).toBeGreaterThanOrEqual(55);
    expect(DUNGEON_CARDS.length).toBeLessThanOrEqual(70);
    expect(ITEMS.length).toBe(30);
    expect(POTIONS.length).toBe(10);
    expect(LEVEL_UPS.length).toBe(6);
    expect(TREASURE_CARDS.length).toBeGreaterThanOrEqual(45);
    expect(ITEMS.filter((i) => i.big).length).toBeGreaterThanOrEqual(5);
    expect(MONSTERS.filter((m) => m.trait).length).toBeGreaterThanOrEqual(8);
  });

  it("validates monsters", () => {
    for (const m of MONSTERS) {
      expect(m.level).toBeGreaterThanOrEqual(1);
      expect(m.level).toBeLessThanOrEqual(20);
      expect(m.treasures).toBeGreaterThanOrEqual(1);
      expect(m.levels).toBe(m.level >= 16 ? 2 : 1);
      expect(m.badStuff.length).toBeGreaterThan(0);
      m.badStuff.forEach(checkEffect);
      if (m.trait?.bonusAgainst) checkRequirement(m.trait.bonusAgainst.against);
    }
    expect(Math.min(...MONSTERS.map((m) => m.level))).toBe(1);
    expect(Math.max(...MONSTERS.map((m) => m.level))).toBe(20);
  });

  it("validates curses, modifiers and potions", () => {
    for (const c of CURSES) {
      expect(c.effects.length).toBeGreaterThan(0);
      c.effects.forEach(checkEffect);
    }
    for (const m of MODIFIERS) {
      expect(Math.abs(m.value)).toBeGreaterThanOrEqual(2);
      expect(Math.abs(m.value)).toBeLessThanOrEqual(10);
      expect(m.treasureDelta).toBeGreaterThanOrEqual(-1);
      expect(m.treasureDelta).toBeLessThanOrEqual(2);
    }
    expect(MODIFIERS.some((m) => m.value > 0)).toBe(true);
    expect(MODIFIERS.some((m) => m.value < 0)).toBe(true);
    for (const p of POTIONS) {
      expect(p.gold % 100).toBe(0);
      expect(p.gold).toBeGreaterThanOrEqual(100);
      expect(p.gold).toBeLessThanOrEqual(400);
      expect(p.effects.length).toBeGreaterThan(0);
      p.effects.forEach(checkEffect);
    }
  });

  it("validates items", () => {
    for (const item of ITEMS) {
      expect(item.bonus).toBeGreaterThanOrEqual(1);
      expect(item.bonus).toBeLessThanOrEqual(5);
      expect(item.gold % 100).toBe(0);
      expect(item.gold).toBeGreaterThanOrEqual(100);
      expect(item.gold).toBeLessThanOrEqual(1000);
      if (item.slot === "hands") expect([1, 2]).toContain(item.hands);
      else expect(item.hands).toBeUndefined();
      if (item.restriction) checkRequirement(item.restriction);
      if (item.bonusFor) checkRequirement(item.bonusFor.for);
    }
    for (const slot of ["head", "armor", "feet", "hands"] as const) {
      expect(ITEMS.some((i) => i.slot === slot)).toBe(true);
    }
    expect(ITEMS.filter((i) => i.restriction || i.bonusFor).length).toBeGreaterThanOrEqual(5);
  });

  it("has each class and race ability exactly once", () => {
    const abilities = [...CLASSES, ...RACES].flatMap((c) => c.abilities).sort();
    expect(abilities).toEqual(
      [
        "cancel_first_curse",
        "extra_big_item",
        "extra_treasure_solo",
        "flee_bonus",
        "hand_limit_6",
        "power_bonus",
        "sell_bonus",
        "wins_ties",
      ].sort(),
    );
  });

  it("keeps seed cards unchanged", () => {
    const boleto = getCard("boleto-vencido");
    expect(boleto).toMatchObject({ kind: "monster", level: 10, treasures: 3, levels: 1 });
    expect(getCard("pombo-de-praca")).toMatchObject({ level: 1, treasures: 1 });
    expect(getCard("sindico-do-apocalipse")).toMatchObject({
      level: 18,
      levels: 2,
      badStuff: [{ type: "death" }],
      trait: { ignoresUpToLevel: 3 },
    });
    expect(getCard("mod-bombado")).toMatchObject({ value: 5, treasureDelta: 1 });
    expect(getCard("mod-de-ressaca")).toMatchObject({ value: -5, treasureDelta: -1 });
    expect(getCard("classe-brigao")).toMatchObject({ abilities: ["wins_ties"] });
    expect(getCard("raca-elfo")).toMatchObject({ abilities: ["flee_bonus"] });
    expect(getCard("geladeira-nas-costas")).toMatchObject({ bonus: 4, gold: 800, big: true });
    expect(getCard("vassoura-de-duas-maos")).toMatchObject({
      hands: 2,
      bonusFor: { for: { classId: "classe-brigao" }, value: 2 },
    });
    expect(getCard("pocao-energetico")).toMatchObject({ effects: [{ type: "combat_bonus", value: 3 }] });
    expect(getCard("pocao-sebo-nas-canelas")).toMatchObject({ effects: [{ type: "auto_flee" }] });
    expect(getCard("maldicao-wifi-caiu")).toMatchObject({ effects: [{ type: "lose_levels", value: 1 }] });
    expect(getCard("monstro-penetra").kind).toBe("wandering");
    expect(getCard("nivel-pix-errado").kind).toBe("level_up");
  });

  it("does not mention other games", () => {
    for (const card of ALL_CARDS) {
      expect(`${card.name} ${card.text}`.toLowerCase()).not.toContain("munchkin");
    }
  });

  it("getCard throws on unknown ids", () => {
    expect(() => getCard("nao-existe")).toThrow();
    expect(hasCard("nao-existe")).toBe(false);
    expect(hasCard("boleto-vencido")).toBe(true);
  });
});
