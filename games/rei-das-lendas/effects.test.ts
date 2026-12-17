/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known monsters */
import { describe, expect, it } from "vitest";
import { buildDeckIds } from "./cards";
import {
  attackTargets,
  bonusOf,
  damage,
  effectiveCost,
  enterSpot,
  heal,
  knockOut,
  newBatch,
  pushFeed,
} from "./effects";
import { FEED_SIZE } from "./constants";
import { giveCard, newState } from "./test-helpers";
import type { GameEvent } from "./types";

describe("effects", () => {
  it("bonusOf sums the keep cards of a kind; effectiveCost applies the discount", () => {
    const s = newState(["a", "b"]);
    const a = s.monsters["a"]!;
    expect(bonusOf(a, "discount")).toBe(0);
    expect(effectiveCost(a, 3)).toBe(3);
    giveCard(s, "a", "bolsa-de-hermes");
    giveCard(s, "a", "garras-de-bronze");
    expect(bonusOf(a, "discount")).toBe(1);
    expect(bonusOf(a, "bonus_damage")).toBe(1);
    expect(effectiveCost(a, 3)).toBe(2);
    expect(effectiveCost(a, 0)).toBe(0);
  });

  it("damage lowers life, never below 0, and knocks out", () => {
    const s = newState(["a", "b"]);
    const events: GameEvent[] = [];
    const hit = damage(s, "b", 3, newBatch(), events);
    expect(hit).toEqual({ targetId: "b", amount: 3, blocked: false, eliminated: false });
    expect(s.monsters["b"]!.hp).toBe(7);
    const kill = damage(s, "b", 30, newBatch(), events);
    expect(kill).toMatchObject({ amount: 7, eliminated: true });
    expect(s.monsters["b"]).toMatchObject({ hp: 0, alive: false, outOrder: 1 });
    expect(events).toContainEqual({ type: "eliminated", playerId: "b" });
  });

  it("armor blocks small hits only, energy_on_hit rewards real damage", () => {
    const s = newState(["a", "b"]);
    giveCard(s, "b", "escamas-de-dragao");
    giveCard(s, "b", "pele-de-tempestade");
    const events: GameEvent[] = [];
    expect(damage(s, "b", 1, newBatch(), events)).toMatchObject({ amount: 0, blocked: true });
    expect(s.monsters["b"]).toMatchObject({ hp: 10, energy: 0 });
    expect(damage(s, "b", 2, newBatch(), events)).toMatchObject({ amount: 2, blocked: false });
    expect(s.monsters["b"]).toMatchObject({ hp: 8, energy: 1 });
  });

  it("knock-outs of one batch share the order and drop the keep cards to the discard", () => {
    const s = newState(["a", "b", "c"]);
    const card = giveCard(s, "b", "cabeca-extra");
    s.spots.olimpo = "b";
    const batch = newBatch();
    knockOut(s, "b", batch, []);
    knockOut(s, "c", batch, []);
    expect(s.monsters["b"]!.outOrder).toBe(1);
    expect(s.monsters["c"]!.outOrder).toBe(1);
    expect(s.outCount).toBe(1);
    expect(s.spots.olimpo).toBeNull();
    expect(s.discard).toContain(card);
    expect(s.monsters["b"]!.cards).toEqual([]);
    knockOut(s, "a", newBatch(), []);
    expect(s.monsters["a"]!.outOrder).toBe(2);
  });

  it("heal stops at maxHp and returns what was healed", () => {
    const s = newState(["a", "b"]);
    s.monsters["a"]!.hp = 8;
    expect(heal(s, "a", 5)).toBe(2);
    expect(s.monsters["a"]!.hp).toBe(10);
  });

  it("enterSpot gives fame (+bonus), replaces and vacates the old spot", () => {
    const s = newState(["a", "b"]);
    s.spotCount = 2;
    giveCard(s, "a", "coroa-de-louros");
    s.spots.santuario = "a";
    const events: GameEvent[] = [];
    enterSpot(s, "a", "olimpo", 1, events);
    expect(s.spots).toEqual({ olimpo: "a", santuario: null });
    expect(s.monsters["a"]!.fame).toBe(2);
    expect(events).toEqual([{ type: "entered", playerId: "a", spot: "olimpo" }]);
  });

  it("attackTargets: inside hits outsiders, outside hits occupants", () => {
    const s = newState(["a", "b", "c", "d"]);
    s.spots.olimpo = "a";
    expect(attackTargets(s, "a")).toEqual(["b", "c", "d"]);
    expect(attackTargets(s, "b")).toEqual(["a"]);
    s.monsters["c"]!.alive = false;
    expect(attackTargets(s, "a")).toEqual(["b", "d"]);
  });

  it("the feed keeps only the latest lines", () => {
    const s = newState(["a", "b"]);
    for (let i = 0; i < FEED_SIZE + 3; i++) pushFeed(s, `l${i}`);
    expect(s.feed).toHaveLength(FEED_SIZE);
    expect(s.feed.at(-1)).toBe(`l${FEED_SIZE + 2}`);
  });

  it("the full deck has unique card instances", () => {
    const ids = buildDeckIds();
    expect(new Set(ids).size).toBe(ids.length);
  });
});
