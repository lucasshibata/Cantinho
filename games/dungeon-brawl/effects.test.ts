import { describe, expect, it } from "vitest";
import { applyCurse, applyEffects, drawCard, killPlayer, setLevel } from "./effects";
import { HIGH, LOW, ctxWith, give, makeState, patchCard, player, stack } from "./test-helpers";

describe("applyEffects", () => {
  it("lose_levels never goes below 1 and emits level_changed", () => {
    const state = makeState();
    player(state, "a").level = 3;
    expect(applyEffects(state, "a", [{ type: "lose_levels", value: 2 }], ctxWith())).toEqual([
      { type: "level_changed", playerId: "a", level: 1 },
    ]);
    expect(applyEffects(state, "a", [{ type: "lose_levels", value: 5 }], ctxWith())).toEqual([]);
    expect(player(state, "a").level).toBe(1);
  });

  it("gain_levels caps at 9 and is a no-op at 9", () => {
    const state = makeState();
    player(state, "a").level = 8;
    applyEffects(state, "a", [{ type: "gain_levels", value: 5 }], ctxWith());
    expect(player(state, "a").level).toBe(9);
    expect(applyEffects(state, "a", [{ type: "gain_levels", value: 1 }], ctxWith())).toEqual([]);
    expect(player(state, "a").level).toBe(9);
  });

  it("lose_item best / random / all, with slot filter, equipped only", () => {
    const equipped = ["capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo"];
    const best = makeState();
    player(best, "a").equipped = [...equipped];
    give(best, "a", ["geladeira-nas-costas"]);
    applyEffects(best, "a", [{ type: "lose_item", which: "best" }], ctxWith());
    expect(player(best, "a").equipped).toEqual(["capacete-de-panela", "chinelo-de-dedo"].filter(Boolean));
    expect(player(best, "a").hand).toEqual(["geladeira-nas-costas"]);
    expect(best.treasureDiscard).toEqual(["colete-de-isopor"]);

    const slot = makeState();
    player(slot, "a").equipped = [...equipped];
    applyEffects(slot, "a", [{ type: "lose_item", which: "best", slot: "head" }], ctxWith());
    expect(player(slot, "a").equipped).toEqual(["colete-de-isopor", "chinelo-de-dedo"]);
    applyEffects(slot, "a", [{ type: "lose_item", which: "all", slot: "feet" }], ctxWith());
    expect(player(slot, "a").equipped).toHaveLength(2);

    const random = makeState();
    player(random, "a").equipped = [...equipped];
    applyEffects(random, "a", [{ type: "lose_item", which: "random" }], ctxWith(HIGH));
    expect(player(random, "a").equipped).toEqual(["capacete-de-panela", "colete-de-isopor"]);

    const all = makeState();
    player(all, "a").equipped = [...equipped];
    applyEffects(all, "a", [{ type: "lose_item", which: "all" }], ctxWith());
    expect(player(all, "a").equipped).toEqual([]);
    expect(all.treasureDiscard).toHaveLength(3);
  });

  it("lose_class / lose_race discard the card and return restricted items", () => {
    patchCard("capacete-de-panela", { restriction: { classId: "classe-brigao" } });
    const state = makeState();
    player(state, "a").classId = "classe-brigao";
    player(state, "a").raceId = "raca-perneta";
    player(state, "a").equipped = ["capacete-de-panela", "colete-de-isopor"];
    applyEffects(state, "a", [{ type: "lose_class" }, { type: "lose_race" }], ctxWith());
    expect(player(state, "a").classId).toBeNull();
    expect(player(state, "a").raceId).toBeNull();
    expect(player(state, "a").equipped).toEqual(["colete-de-isopor"]);
    expect(player(state, "a").hand).toEqual(["capacete-de-panela"]);
    expect(state.dungeonDiscard).toEqual(expect.arrayContaining(["classe-brigao", "raca-perneta"]));
    expect(applyEffects(state, "a", [{ type: "lose_class" }], ctxWith())).toEqual([]);
  });

  it("losing extra_big_item sends the extra big item back", () => {
    patchCard("raca-perneta", { abilities: ["extra_big_item"] });
    patchCard("chinelo-de-dedo", { big: true });
    const state = makeState();
    player(state, "a").raceId = "raca-perneta";
    player(state, "a").equipped = ["chinelo-de-dedo", "geladeira-nas-costas"];
    applyEffects(state, "a", [{ type: "lose_race" }], ctxWith());
    expect(player(state, "a").equipped).toEqual(["chinelo-de-dedo"]);
    expect(player(state, "a").hand).toEqual(["geladeira-nas-costas"]);
  });

  it("discard_hand with a count and with all", () => {
    const state = makeState();
    give(state, "a", ["mod-bombado", "classe-brigao", "capacete-de-panela"]);
    applyEffects(state, "a", [{ type: "discard_hand", count: 2 }], ctxWith(LOW));
    expect(player(state, "a").hand).toEqual(["capacete-de-panela"]);
    expect(state.dungeonDiscard).toEqual(["mod-bombado", "classe-brigao"]);
    applyEffects(state, "a", [{ type: "discard_hand", count: 9 }], ctxWith());
    expect(player(state, "a").hand).toEqual([]);
    give(state, "a", ["mod-bombado", "classe-brigao"]);
    applyEffects(state, "a", [{ type: "discard_hand", count: "all" }], ctxWith());
    expect(player(state, "a").hand).toEqual([]);
  });

  it("draw takes cards from the chosen deck, fewer if it runs out", () => {
    const state = makeState();
    stack(state, "treasure", ["capacete-de-panela", "colete-de-isopor"]);
    applyEffects(state, "a", [{ type: "draw", deck: "treasure", count: 2 }], ctxWith());
    expect(player(state, "a").hand).toEqual(["capacete-de-panela", "colete-de-isopor"]);
    state.dungeonDeck = ["classe-brigao"];
    state.dungeonDiscard = [];
    applyEffects(state, "a", [{ type: "draw", deck: "dungeon", count: 3 }], ctxWith());
    expect(player(state, "a").hand).toHaveLength(3);
  });

  it("combat effects only act during a combat and honor the side", () => {
    const state = makeState();
    expect(applyEffects(state, "a", [{ type: "combat_bonus", value: 3 }, { type: "auto_flee" }], ctxWith())).toEqual([]);
    state.combat = {
      fighterId: "a", helperId: null, help: null, monsters: [], playerBonus: 0, monsterBonus: 0, fleeBonus: 0,
      escaped: false, passed: [], pendingFlee: [], fleeRolls: [],
    };
    applyEffects(state, "a", [{ type: "combat_bonus", value: 3 }], ctxWith());
    applyEffects(state, "a", [{ type: "combat_bonus", value: 2 }], ctxWith(), { side: "monsters" });
    applyEffects(state, "a", [{ type: "flee_bonus", value: 1 }, { type: "auto_flee" }], ctxWith());
    expect(state.combat).toMatchObject({ playerBonus: 3, monsterBonus: 2, fleeBonus: 1, escaped: true });
  });

  it("unknown players are ignored", () => {
    expect(applyEffects(makeState(), "nobody", [{ type: "death" }], ctxWith())).toEqual([]);
  });
});

describe("killPlayer", () => {
  it("is idempotent and keeps level, class and race", () => {
    const state = makeState();
    const a = player(state, "a");
    a.level = 6;
    a.classId = "classe-brigao";
    a.hand = ["mod-bombado"];
    expect(killPlayer(state, "a", ctxWith())).toEqual([{ type: "death", playerId: "a" }]);
    expect(killPlayer(state, "a", ctxWith())).toEqual([]);
    expect(a).toMatchObject({ dead: true, level: 6, classId: "classe-brigao" });
    expect(a.stats.deaths).toBe(1);
  });

  it("heirs: by level desc, ties by seat order; dead players inherit nothing", () => {
    const state = makeState(["a", "b", "c", "d"]);
    player(state, "a").hand = ["mod-bombado", "classe-brigao", "raca-perneta", "capacete-de-panela"];
    player(state, "b").level = 3;
    player(state, "c").level = 3;
    player(state, "d").level = 3;
    player(state, "d").dead = true;
    killPlayer(state, "a", ctxWith(LOW));
    expect(player(state, "b").hand).toEqual(["mod-bombado"]);
    expect(player(state, "c").hand).toEqual(["classe-brigao"]);
    expect(player(state, "d").hand).toEqual([]);
    expect(state.dungeonDiscard).toContain("raca-perneta");
    expect(state.treasureDiscard).toContain("capacete-de-panela");
  });

  it("a lone survivor takes only one card", () => {
    const state = makeState(["a", "b"]);
    player(state, "a").hand = ["mod-bombado", "classe-brigao"];
    killPlayer(state, "a", ctxWith(LOW));
    expect(player(state, "b").hand).toHaveLength(1);
    expect(state.dungeonDiscard).toHaveLength(1);
  });
});

describe("applyCurse", () => {
  it("applies the effects of the curse card", () => {
    const state = makeState();
    player(state, "a").level = 4;
    applyCurse(state, "a", "maldicao-wifi-caiu", ctxWith());
    expect(player(state, "a").level).toBe(3);
  });

  it("the shield blocks only the first curse of each turn", () => {
    patchCard("classe-brigao", { abilities: ["cancel_first_curse"] });
    const state = makeState();
    player(state, "a").level = 4;
    player(state, "a").classId = "classe-brigao";
    expect(applyCurse(state, "a", "maldicao-wifi-caiu", ctxWith())).toEqual([]);
    expect(player(state, "a").level).toBe(4);
    applyCurse(state, "a", "maldicao-wifi-caiu", ctxWith());
    expect(player(state, "a").level).toBe(3);
    state.turn++;
    applyCurse(state, "a", "maldicao-wifi-caiu", ctxWith());
    expect(player(state, "a").level).toBe(3);
  });

  it("ignores non-curse cards", () => {
    const state = makeState();
    expect(applyCurse(state, "a", "mod-bombado", ctxWith())).toEqual([]);
  });
});

describe("decks and levels", () => {
  it("drawCard reshuffles the discard and returns null when both are empty", () => {
    const state = makeState();
    state.treasureDeck = [];
    state.treasureDiscard = ["capacete-de-panela", "colete-de-isopor"];
    const first = drawCard(state, "treasure", ctxWith());
    expect(["capacete-de-panela", "colete-de-isopor"]).toContain(first);
    expect(state.treasureDiscard).toEqual([]);
    drawCard(state, "treasure", ctxWith());
    expect(drawCard(state, "treasure", ctxWith())).toBeNull();
  });

  it("setLevel clamps to 1..10 and only emits on change", () => {
    const state = makeState();
    const events: unknown[] = [];
    setLevel(state, player(state, "a"), 0, events as never[]);
    setLevel(state, player(state, "a"), 99, events as never[]);
    expect(player(state, "a").level).toBe(10);
    expect(events).toEqual([{ type: "level_changed", playerId: "a", level: 10 }]);
  });
});
