import { buildHostView } from "./views";
import { getCard } from "./cards";
import { applyEffects } from "./effects";
import { describe, expect, it } from "vitest";
import {
  BOT_NAMES,
  SELL_GOLD_PER_LEVEL,
  applyInput,
  cardActions,
  charityRecipients,
  combatTotals,
  createInitialState,
  handleTimeout,
  parseInput,
  playerPower,
  waitingOn,
} from "./rules";
import { HIGH, LOW, act, ctxWith, give, kick, makeState, mustOk, passAll, patchCard, player, stack } from "./test-helpers";

describe("createInitialState", () => {
  it("adds bots up to the minimum, deals hands and starts in setup", () => {
    const state = createInitialState([{ id: "h1", name: "Ana" }], ctxWith(), { minSeats: 3 });
    expect(state.order).toHaveLength(3);
    expect(Object.values(state.players).filter((p) => p.isBot).map((p) => p.id).sort()).toEqual(["bot-1", "bot-2"]);
    expect(BOT_NAMES).toContain(state.players["bot-1"]?.name);
    for (const p of Object.values(state.players)) {
      expect(p.hand).toHaveLength(8);
      expect(p.hand.filter((id) => !state.treasureDeck.includes(id)).length).toBeGreaterThan(0);
    }
    expect(state.phase).toBe("setup");
    expect(state.activeId).toBe(state.order[0]);
  });

  it("keeps only humans when they fill the seats", () => {
    const humans = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));
    const state = createInitialState(humans, ctxWith());
    expect(state.order).toHaveLength(4);
    expect(Object.values(state.players).some((p) => p.isBot)).toBe(false);
  });

  it("is deterministic for the same seed", () => {
    const a = createInitialState([{ id: "x", name: "X" }], ctxWith());
    const b = createInitialState([{ id: "x", name: "X" }], ctxWith());
    expect(a).toEqual(b);
  });
});

describe("setup", () => {
  it("starts the game when everybody is ready", () => {
    const state = makeState();
    state.phase = "setup";
    state.ready = [];
    mustOk(act(state, "a", { type: "ready" }));
    expect(state.phase).toBe("setup");
    expect(waitingOn(state)).toEqual(["b", "c"]);
    expect(act(state, "a", { type: "ready" }).ok).toBe(false);
    mustOk(act(state, "b", { type: "ready" }));
    mustOk(act(state, "c", { type: "ready" }));
    expect(state.phase).toBe("door");
    expect(state.activeId).toBe("a");
    expect(state.turn).toBe(1);
  });

  it("starts on timeout", () => {
    const state = makeState();
    state.phase = "setup";
    state.ready = [];
    handleTimeout(state, ctxWith());
    expect(state.phase).toBe("door");
  });

  it("allows equipping and class/race for anyone, but not selling", () => {
    const state = makeState();
    state.phase = "setup";
    give(state, "b", ["capacete-de-panela", "classe-brigao", "colete-de-isopor", "geladeira-nas-costas"]);
    mustOk(act(state, "b", { type: "equip", cardId: "capacete-de-panela" }));
    mustOk(act(state, "b", { type: "play_card", cardId: "classe-brigao" }));
    expect(player(state, "b").classId).toBe("classe-brigao");
    expect(act(state, "b", { type: "sell", cardIds: ["colete-de-isopor", "geladeira-nas-costas"] }).ok).toBe(false);
  });

  it("rejects game actions in setup and unknown actors", () => {
    const state = makeState();
    state.phase = "setup";
    expect(act(state, "a", { type: "kick_door" }).ok).toBe(false);
    expect(act(state, "zzz", { type: "ready" }).ok).toBe(false);
  });
});

describe("door", () => {
  it("monster starts a combat with the active player", () => {
    const state = makeState();
    const ctx = ctxWith();
    stack(state, "dungeon", ["pombo-de-praca"]);
    const result = applyInput(state, "a", { type: "kick_door" }, ctx);
    expect(result).toEqual({
      ok: true,
      events: [{ type: "door_opened", playerId: "a", cardId: "pombo-de-praca", faceUp: true }],
    });
    expect(state.phase).toBe("combat");
    expect(state.doorCardId).toBe("pombo-de-praca");
    expect(state.combat?.fighterId).toBe("a");
    expect(state.log.at(-1)?.text).toContain("deu de cara com Pombo de Praça");
  });

  it("curse hits the active player, is discarded, then trouble", () => {
    const state = makeState();
    player(state, "a").level = 3;
    kick(state, "maldicao-wifi-caiu");
    expect(player(state, "a").level).toBe(2);
    expect(state.dungeonDiscard).toContain("maldicao-wifi-caiu");
    expect(state.phase).toBe("trouble");
  });

  it("other cards go to the hand, then trouble", () => {
    const state = makeState();
    kick(state, "classe-brigao");
    expect(player(state, "a").hand).toEqual(["classe-brigao"]);
    expect(state.phase).toBe("trouble");
  });

  it("only the active player may kick, only in the door phase", () => {
    const state = makeState();
    expect(act(state, "b", { type: "kick_door" }).ok).toBe(false);
    kick(state, "classe-brigao");
    expect(act(state, "a", { type: "kick_door" }).ok).toBe(false);
  });
});

describe("trouble phase", () => {
  function inTrouble() {
    const state = makeState();
    kick(state, "classe-brigao");
    return state;
  }

  it("look_for_trouble fights a monster from the hand", () => {
    const state = inTrouble();
    player(state, "a").hand.push("pombo-de-praca", "mod-bombado");
    expect(act(state, "a", { type: "look_for_trouble", cardId: "mod-bombado" }).ok).toBe(false);
    mustOk(act(state, "a", { type: "look_for_trouble", cardId: "pombo-de-praca" }));
    expect(state.phase).toBe("combat");
    expect(player(state, "a").hand).not.toContain("pombo-de-praca");
  });

  it("loot draws a face-down dungeon card and passes the turn", () => {
    const state = inTrouble();
    stack(state, "dungeon", ["mod-bombado"]);
    const result = act(state, "a", { type: "loot" });
    expect(result.ok && result.events).toEqual([
      { type: "door_opened", playerId: "a", cardId: "mod-bombado", faceUp: false },
    ]);
    expect(player(state, "a").hand).toContain("mod-bombado");
    expect(state.activeId).toBe("b");
    expect(state.phase).toBe("door");
    expect(state.turn).toBe(2);
  });

  it("end_turn skips straight to the next turn", () => {
    const state = inTrouble();
    mustOk(act(state, "a", { type: "end_turn" }));
    expect(state.activeId).toBe("b");
  });

  it("turn start clears the door card and combat", () => {
    const state = inTrouble();
    mustOk(act(state, "a", { type: "end_turn" }));
    expect(state.doorCardId).toBeNull();
    expect(state.combat).toBeNull();
  });
});

describe("combat resolution", () => {
  it("wins when stronger: levels, treasure, discard, next turn", () => {
    const state = makeState();
    player(state, "a").level = 5;
    player(state, "a").equipped = ["capacete-de-panela", "colete-de-isopor"];
    expect(playerPower(state, "a")).toBe(8);
    stack(state, "treasure", ["chinelo-de-dedo"]);
    kick(state, "pombo-de-praca");
    expect(combatTotals(state)).toMatchObject({ playerPower: 8, monsterPower: 1, winning: true });
    passAll(state);
    expect(player(state, "a").level).toBe(6);
    expect(player(state, "a").hand).toEqual(["chinelo-de-dedo"]);
    expect(player(state, "a").stats.monstersKilled).toBe(1);
    expect(state.dungeonDiscard).toContain("pombo-de-praca");
    expect(state.activeId).toBe("b");
    expect(state.phase).toBe("door");
  });

  it("remembers the finished combat for the TV until the next card is drawn", () => {
    const state = makeState();
    player(state, "a").level = 5;
    kick(state, "pombo-de-praca");
    passAll(state);
    expect(state.combat).toBeNull();
    expect(state.lastCombat).toMatchObject({
      fighterId: "a",
      outcome: "won",
      monsterIds: ["pombo-de-praca"],
      levels: 1,
    });
    const view = buildHostView(state);
    expect(view.lastCombat?.monsters.map((m) => m.id)).toEqual(["pombo-de-praca"]);
    kick(state, "pombo-de-praca");
    expect(state.lastCombat).toBeNull();
  });

  it("does not resolve until every seat passed", () => {
    const state = makeState();
    give(state, "b", ["maldicao-wifi-caiu"]);
    give(state, "c", ["maldicao-conta-de-luz"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "pass" }));
    mustOk(act(state, "b", { type: "pass" }));
    expect(state.phase).toBe("combat");
    expect(act(state, "b", { type: "pass" }).ok).toBe(false);
    expect(waitingOn(state)).toEqual(["c"]);
  });

  it("a tie is a loss, unless fighter has wins_ties", () => {
    const lose = makeState();
    player(lose, "a").level = 6;
    give(lose, "b", ["mod-bombado"]);
    kick(lose, "pombo-de-praca");
    mustOk(act(lose, "b", { type: "play_card", cardId: "mod-bombado" }));
    expect(combatTotals(lose)).toMatchObject({ playerPower: 6, monsterPower: 6, winning: false });
    passAll(lose);
    expect(lose.phase).toBe("flee");

    const win = makeState();
    player(win, "a").level = 6;
    player(win, "a").classId = "classe-brigao";
    give(win, "b", ["mod-bombado"]);
    kick(win, "pombo-de-praca");
    mustOk(act(win, "b", { type: "play_card", cardId: "mod-bombado" }));
    expect(combatTotals(win).winning).toBe(true);
    passAll(win);
    expect(player(win, "a").level).toBe(7);
  });

  it("wins_ties also works through the helper", () => {
    const state = makeState();
    player(state, "a").level = 3;
    player(state, "b").level = 3;
    player(state, "b").classId = "classe-brigao";
    give(state, "c", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "c", { type: "play_card", cardId: "mod-bombado" }));
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    expect(combatTotals(state)).toMatchObject({ playerPower: 6, monsterPower: 6, winning: true });
  });

  it("bonusFor on items counts only for the matching class", () => {
    const state = makeState();
    player(state, "a").equipped = ["vassoura-de-duas-maos"];
    expect(playerPower(state, "a")).toBe(1 + 3);
    player(state, "a").classId = "classe-brigao";
    expect(playerPower(state, "a")).toBe(1 + 3 + 2);
  });

  it("monster trait bonusAgainst applies once if fighter or helper matches", () => {
    patchCard("pombo-de-praca", { trait: { bonusAgainst: { against: { classId: "classe-brigao" }, value: 3 } } });
    const state = makeState();
    player(state, "b").classId = "classe-brigao";
    kick(state, "pombo-de-praca");
    expect(combatTotals(state).monsterPower).toBe(1);
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    expect(combatTotals(state).monsterPower).toBe(4);
    player(state, "a").classId = "classe-brigao";
    expect(combatTotals(state).monsterPower).toBe(4);
  });

  it("extra_treasure_solo gives +1 only without a helper", () => {
    patchCard("classe-brigao", { abilities: ["extra_treasure_solo"] });
    const state = makeState();
    player(state, "a").level = 5;
    player(state, "a").classId = "classe-brigao";
    stack(state, "treasure", ["capacete-de-panela", "colete-de-isopor"]);
    kick(state, "pombo-de-praca");
    passAll(state);
    expect(player(state, "a").hand).toEqual(["capacete-de-panela", "colete-de-isopor"]);
  });

  it("winning with too empty treasure deck draws fewer", () => {
    const state = makeState();
    player(state, "a").level = 5;
    state.treasureDeck = [];
    state.treasureDiscard = [];
    kick(state, "pombo-de-praca");
    passAll(state);
    expect(player(state, "a").hand).toEqual([]);
    expect(player(state, "a").level).toBe(6);
  });

  it("reaching level 10 by combat ends the game", () => {
    const state = makeState();
    player(state, "a").level = 9;
    const events = (() => {
      kick(state, "pombo-de-praca");
      const out: unknown[] = [];
      for (const id of state.order) {
        const r = act(state, id, { type: "pass" });
        if (r.ok) out.push(...r.events);
      }
      return out;
    })();
    expect(state.phase).toBe("final");
    expect(state.winnerId).toBe("a");
    expect(player(state, "a").level).toBe(10);
    expect(events).toContainEqual({ type: "game_over", winnerId: "a" });
    expect(act(state, "b", { type: "kick_door" }).ok).toBe(false);
  });

  it("big monsters give their `levels`", () => {
    const state = makeState();
    player(state, "a").level = 8;
    player(state, "a").equipped = ["geladeira-nas-costas", "chinelo-de-dedo", "capacete-de-panela"]; // 8+4+2+1 = 15
    give(state, "b", ["mod-de-ressaca"]);
    kick(state, "sindico-do-apocalipse"); // 18
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-de-ressaca" })); // 13
    mustOk(act(state, "a", { type: "ask_help", helperId: "c", share: 0 }));
    mustOk(act(state, "c", { type: "answer_help", accept: true })); // + c level 1 = 16
    expect(combatTotals(state)).toMatchObject({ playerPower: 16, monsterPower: 13, winning: true });
    passAll(state);
    expect(player(state, "a").level).toBe(10);
    expect(state.phase).toBe("final");
  });
});

describe("modifiers, wandering monsters and potions", () => {
  it("modifiers target a monster, clear passes and reset nothing but the passes (no timers)", () => {
    const state = makeState();
    give(state, "b", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "pass" }));
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-bombado", target: { kind: "monster", index: 0 } }, ctxWith(LOW, 9000)));
    // The fighter's pass is cleared; b and c have nothing left to play and pass automatically.
    expect(state.combat?.passed).toEqual(["b", "c"]);
    expect(state.combat?.monsters[0]?.modifierIds).toEqual(["mod-bombado"]);
    expect(combatTotals(state).monsterPowers).toEqual([6]);
  });

  it("modifier rejections: no combat, bad index, not in hand", () => {
    const state = makeState();
    give(state, "b", ["mod-bombado"]);
    expect(act(state, "b", { type: "play_card", cardId: "mod-bombado" }).ok).toBe(false);
    kick(state, "pombo-de-praca");
    expect(act(state, "b", { type: "play_card", cardId: "mod-bombado", target: { kind: "monster", index: 3 } }).ok).toBe(false);
    expect(act(state, "b", { type: "play_card", cardId: "mod-bombado", target: { kind: "player", playerId: "a" } }).ok).toBe(false);
    expect(act(state, "c", { type: "play_card", cardId: "mod-bombado" }).ok).toBe(false);
  });

  it("modifier treasureDelta changes the loot (never below 0)", () => {
    const state = makeState();
    player(state, "a").level = 8;
    give(state, "b", ["mod-de-ressaca", "mod-de-ressaca"]);
    stack(state, "treasure", ["capacete-de-panela"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-de-ressaca" }));
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-de-ressaca" }));
    passAll(state);
    expect(player(state, "a").hand).toEqual([]);
    expect(player(state, "a").level).toBe(9);
  });

  it("wandering monster joins the combat; both cards are consumed", () => {
    const state = makeState();
    give(state, "b", ["monstro-penetra", "boleto-vencido"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "b", { type: "play_card", cardId: "boleto-vencido" }));
    expect(state.combat?.monsters.map((m) => m.cardId)).toEqual(["pombo-de-praca", "boleto-vencido"]);
    expect(player(state, "b").hand).toEqual([]);
    expect(state.dungeonDiscard).toContain("monstro-penetra");
    expect(combatTotals(state).monsterPower).toBe(11);
  });

  it("wandering needs the wandering card and a combat", () => {
    const state = makeState();
    give(state, "b", ["boleto-vencido"]);
    kick(state, "pombo-de-praca");
    expect(act(state, "b", { type: "play_card", cardId: "boleto-vencido" }).ok).toBe(false);
    give(state, "b", ["monstro-penetra"]);
    expect(act(state, "b", { type: "play_card", cardId: "monstro-penetra" }).ok).toBe(false);
  });

  it("potion on the players' side vs the monsters' side", () => {
    const state = makeState();
    give(state, "b", ["pocao-energetico"]);
    give(state, "c", ["pocao-energetico"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "b", { type: "play_card", cardId: "pocao-energetico", target: { kind: "player", playerId: "a" } }));
    expect(combatTotals(state)).toMatchObject({ playerPower: 4, monsterPower: 1 });
    mustOk(act(state, "c", { type: "play_card", cardId: "pocao-energetico", target: { kind: "monster", index: 0 } }));
    expect(combatTotals(state)).toMatchObject({ playerPower: 4, monsterPower: 4 });
    expect(state.treasureDiscard).toContain("pocao-energetico");
  });

  it("potions only work in combat", () => {
    const state = makeState();
    give(state, "a", ["pocao-energetico"]);
    expect(act(state, "a", { type: "play_card", cardId: "pocao-energetico" }).ok).toBe(false);
  });

  it("auto_flee ends the combat with no reward or penalty", () => {
    const state = makeState();
    give(state, "a", ["pocao-sebo-nas-canelas"]);
    give(state, "b", ["pocao-sebo-nas-canelas"]);
    kick(state, "boleto-vencido");
    expect(act(state, "b", { type: "play_card", cardId: "pocao-sebo-nas-canelas" }).ok).toBe(false);
    mustOk(act(state, "a", { type: "play_card", cardId: "pocao-sebo-nas-canelas" }));
    expect(state.combat).toBeNull();
    expect(state.dungeonDiscard).toContain("boleto-vencido");
    expect(player(state, "a").level).toBe(1);
    expect(player(state, "a").stats.monstersKilled).toBe(0);
    expect(state.activeId).toBe("b");
    expect(state.phase).toBe("door");
  });

  it("auto_flee works for an accepted helper", () => {
    const state = makeState();
    give(state, "b", ["pocao-sebo-nas-canelas"]);
    kick(state, "boleto-vencido");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 1 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    mustOk(act(state, "b", { type: "play_card", cardId: "pocao-sebo-nas-canelas" }));
    expect(state.combat).toBeNull();
  });
});

describe("help", () => {
  it("accept: helper power counts and treasures split (helper gets the last cards)", () => {
    const state = makeState();
    player(state, "a").level = 5;
    player(state, "b").level = 6;
    stack(state, "treasure", ["capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo"]);
    kick(state, "boleto-vencido");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 2 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    expect(state.combat?.helperId).toBe("b");
    expect(state.combat?.passed).toEqual(["b", "c"]); // auto-pass: empty hands
    expect(combatTotals(state).playerPower).toBe(11);
    passAll(state);
    expect(player(state, "a").hand).toEqual(["capacete-de-panela"]);
    expect(player(state, "b").hand).toEqual(["colete-de-isopor", "chinelo-de-dedo"]);
    expect(player(state, "a").level).toBe(6);
    expect(player(state, "b").level).toBe(6);
    expect(player(state, "b").stats.timesHelped).toBe(1);
  });

  it("decline clears the request and allows asking someone else", () => {
    const state = makeState();
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    expect(act(state, "a", { type: "ask_help", helperId: "c", share: 0 }).ok).toBe(false);
    expect(waitingOn(state)).toContain("b");
    expect(act(state, "c", { type: "answer_help", accept: true }).ok).toBe(false);
    mustOk(act(state, "b", { type: "answer_help", accept: false }));
    expect(state.combat?.help).toBeNull();
    mustOk(act(state, "a", { type: "ask_help", helperId: "c", share: 0 }));
  });

  it("only one helper per combat", () => {
    const state = makeState();
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    expect(act(state, "a", { type: "ask_help", helperId: "c", share: 0 }).ok).toBe(false);
  });

  it("validates helper and share", () => {
    const state = makeState();
    kick(state, "pombo-de-praca"); // 1 treasure
    expect(act(state, "a", { type: "ask_help", helperId: "a", share: 0 }).ok).toBe(false);
    expect(act(state, "a", { type: "ask_help", helperId: "zzz", share: 0 }).ok).toBe(false);
    expect(act(state, "a", { type: "ask_help", helperId: "b", share: 2 }).ok).toBe(false);
    expect(act(state, "b", { type: "ask_help", helperId: "c", share: 0 }).ok).toBe(false);
    player(state, "b").dead = true;
    expect(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }).ok).toBe(false);
  });

  it("a pending request is declined when the window resolves", () => {
    const state = makeState();
    player(state, "a").level = 8;
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 1 }));
    handleTimeout(state, ctxWith());
    expect(state.combat).toBeNull();
    expect(player(state, "a").level).toBe(9);
    expect(player(state, "b").stats.timesHelped).toBe(0);
  });
});

describe("fleeing", () => {
  function lostFight(monster: string, setup?: (s: ReturnType<typeof makeState>) => void) {
    const state = makeState();
    setup?.(state);
    kick(state, monster);
    passAll(state);
    expect(state.phase).toBe("flee");
    return state;
  }

  it("queues one roll per monster for fighter then helper", () => {
    const state = makeState();
    give(state, "c", ["monstro-penetra", "pombo-de-praca"]);
    kick(state, "boleto-vencido");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    mustOk(act(state, "c", { type: "play_card", cardId: "pombo-de-praca" }));
    passAll(state);
    expect(state.combat?.pendingFlee).toEqual([
      { playerId: "a", monsterIndex: 0 },
      { playerId: "a", monsterIndex: 1 },
      { playerId: "b", monsterIndex: 0 },
      { playerId: "b", monsterIndex: 1 },
    ]);
    expect(waitingOn(state)).toEqual(["a"]);
  });

  it("success: die + bonus >= 5 (fleeModifier -1 for the boleto)", () => {
    const state = lostFight("boleto-vencido");
    const result = applyInput(state, "a", { type: "roll_flee" }, ctxWith(HIGH));
    expect(result).toEqual({ ok: true, events: [{ type: "flee_roll", playerId: "a", die: 6, success: true }] });
    expect(state.activeId).toBe("b");
    expect(player(state, "a").level).toBe(1);
    expect(state.dungeonDiscard).toContain("boleto-vencido");
  });

  it("only the next roller may roll", () => {
    const state = lostFight("boleto-vencido");
    expect(act(state, "b", { type: "roll_flee" }).ok).toBe(false);
  });

  it("records how the flee ended", () => {
    const ok = lostFight("boleto-vencido");
    mustOk(act(ok, "a", { type: "roll_flee" }, ctxWith(HIGH)));
    expect(ok.lastCombat?.outcome).toBe("fled");
    const bad = lostFight("boleto-vencido", (s) => (player(s, "a").level = 4));
    mustOk(act(bad, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(bad.lastCombat?.outcome).toBe("caught");
  });

  it("failure applies the bad stuff", () => {
    const state = lostFight("boleto-vencido", (s) => (player(s, "a").level = 4));
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(player(state, "a").level).toBe(2);
    expect(state.combat).toBeNull();
    expect(state.activeId).toBe("b");
  });

  it("die 5 minus 1 fails, but flee_bonus ability saves it", () => {
    const random = () => 0.7; // die 5
    const a = lostFight("boleto-vencido", (s) => (player(s, "a").level = 4));
    mustOk(act(a, "a", { type: "roll_flee" }, ctxWith(random)));
    expect(player(a, "a").level).toBe(2);
    patchCard("raca-elfo", { abilities: ["flee_bonus"] });
    const b = lostFight("boleto-vencido", (s) => {
      player(s, "a").level = 4;
      player(s, "a").raceId = "raca-elfo";
    });
    mustOk(act(b, "a", { type: "roll_flee" }, ctxWith(random)));
    expect(player(b, "a").level).toBe(4);
    expect(b.combat).toBeNull();
  });

  it("combat flee bonus adds up (potion-style)", () => {
    const state = lostFight("boleto-vencido", (s) => (player(s, "a").level = 4));
    (state.combat as { fleeBonus: number }).fleeBonus = 2;
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(() => 0.34))); // die 3 +2 -1 = 4 fail
    expect(player(state, "a").level).toBe(2);
    const second = lostFight("boleto-vencido", (s) => (player(s, "a").level = 4));
    (second.combat as { fleeBonus: number }).fleeBonus = 3;
    mustOk(act(second, "a", { type: "roll_flee" }, ctxWith(() => 0.34))); // 3+3-1 = 5 ok
    expect(player(second, "a").level).toBe(4);
  });

  it("ignoresUpToLevel escapes automatically (die still recorded)", () => {
    const state = lostFight("sindico-do-apocalipse", (s) => (player(s, "a").level = 3));
    const result = applyInput(state, "a", { type: "roll_flee" }, ctxWith(LOW));
    expect(result).toEqual({ ok: true, events: [{ type: "flee_roll", playerId: "a", die: 1, success: true }] });
    expect(player(state, "a").dead).toBe(false);
  });

  it("above ignoresUpToLevel the sindico kills", () => {
    const state = lostFight("sindico-do-apocalipse", (s) => (player(s, "a").level = 4));
    const result = applyInput(state, "a", { type: "roll_flee" }, ctxWith(LOW));
    expect(result.ok && result.events).toContainEqual({ type: "death", playerId: "a" });
    expect(player(state, "a").dead).toBe(true);
  });

  it("losing the pombo costs the best head item", () => {
    const state = makeState();
    player(state, "a").equipped = ["capacete-de-panela"];
    give(state, "b", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "b", { type: "play_card", cardId: "mod-bombado" })); // pombo 6 vs a 2
    passAll(state);
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(player(state, "a").equipped).toEqual([]);
    expect(state.treasureDiscard).toContain("capacete-de-panela");
  });

  it("the engine default action rolls the flee die", () => {
    const state = lostFight("boleto-vencido");
    const events = handleTimeout(state, ctxWith(HIGH, 7000));
    expect(events).toEqual([{ type: "flee_roll", playerId: "a", die: 6, success: true }]);
    expect(state.phase).toBe("door");
  });

  it("the flee phase has no timer", () => {
    const state = makeState();
    kick(state, "boleto-vencido");
    passAll(state, ctxWith(LOW, 2000));
  });
});

describe("death", () => {
  function dying() {
    const state = makeState();
    const a = player(state, "a");
    a.level = 4;
    a.classId = "classe-brigao";
    a.hand = ["mod-bombado", "classe-brigao"];
    a.equipped = ["capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo"];
    player(state, "b").level = 2;
    player(state, "c").level = 5;
    kick(state, "sindico-do-apocalipse");
    passAll(state);
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    return state;
  }

  it("distributes one card each by level desc, rest discarded, keeps class and level", () => {
    const state = dying();
    const a = player(state, "a");
    expect(a.dead).toBe(true);
    expect(a.hand).toEqual([]);
    expect(a.equipped).toEqual([]);
    expect(a.classId).toBe("classe-brigao");
    expect(a.level).toBe(4);
    expect(a.stats.deaths).toBe(1);
    // random 0 always takes the first card of the pool: hand first, then equipped
    expect(player(state, "c").hand).toEqual(["mod-bombado"]);
    expect(player(state, "b").hand).toEqual(["classe-brigao"]);
    expect(state.treasureDiscard).toEqual(
      expect.arrayContaining(["capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo"]),
    );
  });

  it("the turn moves on while the dead player waits for revival", () => {
    const state = dying();
    expect(state.activeId).toBe("b");
    expect(state.phase).toBe("door");
    expect(player(state, "a").dead).toBe(true);
  });
});

describe("death is final", () => {
  it("skips the turn of the dead, who never come back and cannot act", () => {
    const state = makeState();
    player(state, "a").dead = true;
    state.activeId = "c";
    state.phase = "trouble";
    mustOk(act(state, "c", { type: "end_turn" }));
    expect(state.activeId).toBe("b");
    expect(player(state, "a").dead).toBe(true);
    expect(player(state, "a").hand).toHaveLength(0);
    give(state, "a", ["mod-bombado"]);
    expect(act(state, "a", { type: "pass" }).ok).toBe(false);
  });

  it("the last one standing wins at once", () => {
    const state = makeState();
    player(state, "b").dead = true;
    player(state, "a").level = 4;
    kick(state, "sindico-do-apocalipse");
    expect(waitingOn(state)).not.toContain("b");
    passAll(state);
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(player(state, "a").dead).toBe(true);
    expect(state.phase).toBe("final");
    expect(state.winnerId).toBe("c");
  });

  it("ends when no human is alive: highest living level wins", () => {
    const state = makeState();
    player(state, "b").isBot = true;
    player(state, "c").isBot = true;
    player(state, "a").level = 4;
    player(state, "b").level = 3;
    player(state, "c").level = 2;
    kick(state, "sindico-do-apocalipse");
    passAll(state);
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(state.phase).toBe("final");
    expect(state.winnerId).toBe("b");
  });

  it("dead players cannot be cursed", () => {
    const state = makeState();
    player(state, "c").dead = true;
    give(state, "b", ["maldicao-wifi-caiu"]);
    expect(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "c" } }).ok).toBe(false);
  });

  it("death skips later flee rolls of that player", () => {
    const state = makeState();
    player(state, "a").level = 4;
    player(state, "b").level = 4;
    give(state, "c", ["monstro-penetra", "boleto-vencido"]);
    kick(state, "sindico-do-apocalipse");
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    mustOk(act(state, "b", { type: "answer_help", accept: true }));
    mustOk(act(state, "c", { type: "play_card", cardId: "boleto-vencido" }));
    passAll(state);
    expect(state.combat?.pendingFlee).toHaveLength(4);
    mustOk(act(state, "a", { type: "roll_flee" }, ctxWith(LOW)));
    expect(state.combat?.pendingFlee.map((e) => e.playerId)).toEqual(["b", "b"]);
  });
});

describe("charity", () => {
  function overfull(levels: [number, number, number]) {
    const state = makeState();
    levels.forEach((level, i) => (player(state, ["a", "b", "c"][i] as string).level = level));
    state.phase = "trouble";
    give(state, "a", ["mod-bombado", "mod-de-ressaca", "classe-brigao", "raca-elfo", "pombo-de-praca", "boleto-vencido", "chinelo-de-dedo"]);
    mustOk(act(state, "a", { type: "end_turn" }));
    return state;
  }

  it("goes to charity when over the limit; exact count required", () => {
    const state = overfull([4, 1, 3]);
    expect(state.phase).toBe("charity");
    expect(state.activeId).toBe("a");
    expect(act(state, "a", { type: "charity", cardIds: ["mod-bombado"] }).ok).toBe(false);
    expect(act(state, "a", { type: "charity", cardIds: ["mod-bombado", "mod-bombado"] }).ok).toBe(false);
    expect(act(state, "a", { type: "charity", cardIds: ["mod-bombado", "not-mine"] }).ok).toBe(false);
    expect(act(state, "b", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca"] }).ok).toBe(false);
  });

  it("gives to the single lowest-level other player", () => {
    const state = overfull([4, 1, 3]);
    mustOk(act(state, "a", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca"] }));
    expect(player(state, "b").hand).toEqual(["mod-bombado", "mod-de-ressaca"]);
    expect(player(state, "a").hand).toHaveLength(5);
    expect(state.activeId).toBe("b");
  });

  it("deals round-robin to tied lowest players", () => {
    const state = makeState();
    state.phase = "trouble";
    player(state, "a").level = 3;
    give(state, "a", ["mod-bombado", "mod-de-ressaca", "classe-brigao", "raca-elfo", "pombo-de-praca", "boleto-vencido", "chinelo-de-dedo", "capacete-de-panela"]);
    mustOk(act(state, "a", { type: "end_turn" }));
    mustOk(act(state, "a", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca", "classe-brigao"] }));
    expect(player(state, "b").hand).toEqual(["mod-bombado", "classe-brigao"]);
    expect(player(state, "c").hand).toEqual(["mod-de-ressaca"]);
  });

  it("discards when the active player is lowest or all are equal", () => {
    const lowest = overfull([1, 2, 3]);
    mustOk(act(lowest, "a", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca"] }));
    expect(lowest.dungeonDiscard).toEqual(expect.arrayContaining(["mod-bombado", "mod-de-ressaca"]));
    expect(player(lowest, "b").hand).toEqual([]);
    const equal = overfull([2, 2, 2]);
    mustOk(act(equal, "a", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca"] }));
    expect(equal.dungeonDiscard).toContain("mod-bombado");
    const co = overfull([2, 2, 5]);
    mustOk(act(co, "a", { type: "charity", cardIds: ["mod-bombado", "mod-de-ressaca"] }));
    expect(player(co, "b").hand).toEqual([]);
  });

  it("hand_limit_6 raises the limit", () => {
    patchCard("raca-elfo", { abilities: ["hand_limit_6"] });
    const state = makeState();
    player(state, "a").raceId = "raca-elfo";
    state.phase = "trouble";
    give(state, "a", ["mod-bombado", "mod-de-ressaca", "classe-brigao", "pombo-de-praca", "boleto-vencido", "chinelo-de-dedo"]);
    mustOk(act(state, "a", { type: "end_turn" }));
    expect(state.activeId).toBe("b");
  });

  it("timeout gives away the lowest-gold cards", () => {
    const state = overfull([4, 1, 3]);
    player(state, "a").hand = ["colete-de-isopor", "mod-bombado", "capacete-de-panela", "chinelo-de-dedo", "geladeira-nas-costas", "pocao-energetico", "vassoura-de-duas-maos"];
    handleTimeout(state, ctxWith());
    expect(player(state, "b").hand).toEqual(["mod-bombado", "capacete-de-panela"]);
    expect(state.activeId).toBe("b");
  });

  it("combat skips the trouble phase and goes to charity when over the limit", () => {
    const state = makeState();
    player(state, "a").level = 5;
    give(state, "a", ["mod-bombado", "mod-de-ressaca", "classe-brigao", "raca-elfo", "boleto-vencido"]);
    stack(state, "treasure", ["capacete-de-panela"]);
    kick(state, "pombo-de-praca");
    passAll(state);
    expect(state.phase).toBe("charity");
  });
});

describe("selling", () => {
  function atDoor() {
    return makeState();
  }

  it("any amount goes to the piggy bank; every 1000 becomes a level and the rest stays", () => {
    const state = atDoor();
    give(state, "a", ["colete-de-isopor", "geladeira-nas-costas", "capacete-de-panela"]);
    mustOk(act(state, "a", { type: "sell", cardIds: ["colete-de-isopor", "capacete-de-panela"] })); // 400 + 200
    expect(player(state, "a").level).toBe(1);
    expect(player(state, "a").savings).toBe(600);
    mustOk(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas"] })); // + 800 = 1400
    expect(player(state, "a").level).toBe(2);
    expect(player(state, "a").savings).toBe(400);
    expect(player(state, "a").stats.itemsSold).toBe(3);
    expect(state.treasureDiscard).toEqual(expect.arrayContaining(["colete-de-isopor", "geladeira-nas-costas"]));
  });

  it("keeps the savings above the level cap", () => {
    const state = atDoor();
    player(state, "a").level = 8;
    player(state, "a").savings = 900;
    give(state, "a", ["freezer-horizontal", "geladeira-nas-costas"]);
    mustOk(act(state, "a", { type: "sell", cardIds: ["freezer-horizontal", "geladeira-nas-costas"] }));
    expect(player(state, "a").level).toBe(9);
    expect(player(state, "a").savings).toBeGreaterThan(SELL_GOLD_PER_LEVEL);
  });

  it("works with equipped items and potions", () => {
    const state = atDoor();
    player(state, "a").equipped = ["geladeira-nas-costas"];
    give(state, "a", ["pocao-energetico", "chinelo-de-dedo"]);
    mustOk(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "pocao-energetico"] }));
    expect(player(state, "a").equipped).toEqual([]);
    expect(player(state, "a").level).toBe(2);
  });

  it("sell_bonus multiplies by 1.5", () => {
    patchCard("classe-brigao", { abilities: ["sell_bonus"] });
    const state = atDoor();
    player(state, "a").classId = "classe-brigao";
    give(state, "a", ["chinelo-de-dedo", "colete-de-isopor", "capacete-de-panela"]); // 900 * 1.5 = 1350
    mustOk(act(state, "a", { type: "sell", cardIds: ["chinelo-de-dedo", "colete-de-isopor", "capacete-de-panela"] }));
    expect(player(state, "a").level).toBe(2);
  });

  it("caps at level 9 and rejects at level 9", () => {
    const state = atDoor();
    player(state, "a").level = 8;
    give(state, "a", ["geladeira-nas-costas", "vassoura-de-duas-maos", "colete-de-isopor", "chinelo-de-dedo", "capacete-de-panela", "pocao-energetico"]); // 2400 -> +2
    mustOk(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "vassoura-de-duas-maos", "colete-de-isopor", "chinelo-de-dedo", "capacete-de-panela"] }));
    expect(player(state, "a").level).toBe(9);
    give(state, "a", ["geladeira-nas-costas", "vassoura-de-duas-maos"]);
    expect(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "vassoura-de-duas-maos"] }).ok).toBe(false);
  });

  it("only on your own turn, outside combat; rejects bad selections", () => {
    const state = atDoor();
    give(state, "b", ["geladeira-nas-costas", "vassoura-de-duas-maos"]);
    expect(act(state, "b", { type: "sell", cardIds: ["geladeira-nas-costas", "vassoura-de-duas-maos"] }).ok).toBe(false);
    give(state, "a", ["geladeira-nas-costas", "mod-bombado", "vassoura-de-duas-maos"]);
    expect(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "geladeira-nas-costas"] }).ok).toBe(false);
    expect(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "mod-bombado"] }).ok).toBe(false);
    expect(act(state, "a", { type: "sell", cardIds: [] }).ok).toBe(false);
    kick(state, "pombo-de-praca");
    expect(act(state, "a", { type: "sell", cardIds: ["geladeira-nas-costas", "vassoura-de-duas-maos"] }).ok).toBe(false);
  });
});

describe("level up cards", () => {
  it("adds one level, never to 10", () => {
    const state = makeState();
    give(state, "b", ["nivel-pix-errado"]);
    player(state, "b").level = 8;
    mustOk(act(state, "b", { type: "play_card", cardId: "nivel-pix-errado" })); // any time, not only own turn
    expect(player(state, "b").level).toBe(9);
    give(state, "b", ["nivel-pix-errado"]);
    expect(act(state, "b", { type: "play_card", cardId: "nivel-pix-errado" }).ok).toBe(false);
    expect(player(state, "b").level).toBe(9);
  });

  it("emits level_changed", () => {
    const state = makeState();
    give(state, "a", ["nivel-pix-errado"]);
    const result = act(state, "a", { type: "play_card", cardId: "nivel-pix-errado" });
    expect(result.ok && result.events).toContainEqual({ type: "level_changed", playerId: "a", level: 2 });
  });
});

describe("equipment", () => {
  it("equips, unequips; slot conflict returns the old item", () => {
    const state = makeState();
    give(state, "a", ["colete-de-isopor", "geladeira-nas-costas", "capacete-de-panela"]);
    mustOk(act(state, "a", { type: "equip", cardId: "colete-de-isopor" }));
    mustOk(act(state, "a", { type: "equip", cardId: "geladeira-nas-costas" }));
    expect(player(state, "a").equipped).toEqual(["geladeira-nas-costas"]);
    expect(player(state, "a").hand).toContain("colete-de-isopor");
    mustOk(act(state, "a", { type: "equip", cardId: "capacete-de-panela" }));
    mustOk(act(state, "a", { type: "unequip", cardId: "capacete-de-panela" }));
    expect(player(state, "a").hand).toContain("capacete-de-panela");
    expect(act(state, "a", { type: "unequip", cardId: "capacete-de-panela" }).ok).toBe(false);
  });

  it("hands limit: a two-hand item pushes out the one-hand item", () => {
    const state = makeState();
    give(state, "a", ["chinelo-de-dedo", "vassoura-de-duas-maos"]);
    mustOk(act(state, "a", { type: "equip", cardId: "chinelo-de-dedo" }));
    mustOk(act(state, "a", { type: "equip", cardId: "vassoura-de-duas-maos" }));
    expect(player(state, "a").equipped).toEqual(["vassoura-de-duas-maos"]);
    mustOk(act(state, "a", { type: "equip", cardId: "chinelo-de-dedo" }));
    expect(player(state, "a").equipped).toEqual(["chinelo-de-dedo"]);
    expect(player(state, "a").hand).toEqual(["vassoura-de-duas-maos"]);
  });

  it("big items: limit 1, 2 with extra_big_item", () => {
    patchCard("chinelo-de-dedo", { big: true });
    const first = makeState();
    give(first, "a", ["chinelo-de-dedo", "geladeira-nas-costas"]);
    mustOk(act(first, "a", { type: "equip", cardId: "chinelo-de-dedo" }));
    mustOk(act(first, "a", { type: "equip", cardId: "geladeira-nas-costas" }));
    expect(player(first, "a").equipped).toEqual(["geladeira-nas-costas"]);
    expect(player(first, "a").hand).toEqual(["chinelo-de-dedo"]);

    patchCard("raca-elfo", { abilities: ["extra_big_item"] });
    const second = makeState();
    player(second, "a").raceId = "raca-elfo";
    give(second, "a", ["chinelo-de-dedo", "geladeira-nas-costas"]);
    mustOk(act(second, "a", { type: "equip", cardId: "chinelo-de-dedo" }));
    mustOk(act(second, "a", { type: "equip", cardId: "geladeira-nas-costas" }));
    expect(player(second, "a").equipped).toEqual(["chinelo-de-dedo", "geladeira-nas-costas"]);
  });

  it("restrictions must match class/race; replacing a class returns restricted items", () => {
    patchCard("capacete-de-panela", { restriction: { classId: "classe-brigao" } });
    const state = makeState();
    give(state, "a", ["capacete-de-panela", "classe-brigao"]);
    expect(act(state, "a", { type: "equip", cardId: "capacete-de-panela" }).ok).toBe(false);
    mustOk(act(state, "a", { type: "play_card", cardId: "classe-brigao" }));
    mustOk(act(state, "a", { type: "equip", cardId: "capacete-de-panela" }));
    expect(player(state, "a").equipped).toEqual(["capacete-de-panela"]);
  });

  it("playing a race discards the previous one", () => {
    patchCard("capacete-de-panela", { restriction: { classId: "classe-brigao" } });
    const state = makeState();
    player(state, "a").classId = "classe-brigao";
    player(state, "a").equipped = ["capacete-de-panela"];
    // only one race seed exists: replace it with itself to check discard-and-replace
    player(state, "a").raceId = "raca-elfo";
    give(state, "a", ["raca-elfo"]);
    mustOk(act(state, "a", { type: "play_card", cardId: "raca-elfo" }));
    expect(state.dungeonDiscard).toContain("raca-elfo");
    expect(player(state, "a").raceId).toBe("raca-elfo");
    expect(player(state, "a").equipped).toEqual(["capacete-de-panela"]);
  });

  it("cannot manage items out of turn or in combat", () => {
    const state = makeState();
    give(state, "b", ["capacete-de-panela"]);
    expect(act(state, "b", { type: "equip", cardId: "capacete-de-panela" }).ok).toBe(false);
    give(state, "a", ["capacete-de-panela"]);
    kick(state, "pombo-de-praca");
    expect(act(state, "a", { type: "equip", cardId: "capacete-de-panela" }).ok).toBe(false);
  });
});

describe("curses", () => {
  it("any player may curse any seated player outside setup/final; counts stats", () => {
    const state = makeState();
    player(state, "c").level = 4;
    give(state, "b", ["maldicao-wifi-caiu"]);
    mustOk(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "c" } }));
    expect(player(state, "c").level).toBe(3);
    expect(player(state, "b").stats.cursesCast).toBe(1);
    expect(state.dungeonDiscard).toContain("maldicao-wifi-caiu");
  });

  it("needs a player target and not in setup", () => {
    const state = makeState();
    give(state, "b", ["maldicao-wifi-caiu"]);
    expect(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu" }).ok).toBe(false);
    expect(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "nope" } }).ok).toBe(false);
    state.phase = "setup";
    expect(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "c" } }).ok).toBe(false);
  });

  it("cancel_first_curse ignores one curse per turn", () => {
    patchCard("classe-brigao", { abilities: ["cancel_first_curse"] });
    const state = makeState();
    player(state, "c").level = 5;
    player(state, "c").classId = "classe-brigao";
    give(state, "b", ["maldicao-wifi-caiu", "maldicao-wifi-caiu"]);
    const curse = { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "c" } } as const;
    mustOk(act(state, "b", curse));
    expect(player(state, "c").level).toBe(5);
    expect(player(state, "c").curseShieldUsedTurn).toBe(1);
    mustOk(act(state, "b", curse));
    expect(player(state, "c").level).toBe(4);
    state.turn = 2;
    give(state, "b", ["maldicao-wifi-caiu"]);
    mustOk(act(state, "b", curse));
    expect(player(state, "c").level).toBe(4);
  });

  it("a curse during the combat window clears passes", () => {
    const state = makeState();
    give(state, "b", ["maldicao-wifi-caiu"]);
    kick(state, "pombo-de-praca");
    mustOk(act(state, "a", { type: "pass" }));
    mustOk(act(state, "b", { type: "play_card", cardId: "maldicao-wifi-caiu", target: { kind: "player", playerId: "a" } }));
    expect(state.combat?.passed).not.toContain("a");
  });
});

describe("decks", () => {
  it("reshuffles the discard when the dungeon deck is empty", () => {
    const state = makeState();
    state.dungeonDeck = [];
    state.dungeonDiscard = ["classe-brigao", "raca-elfo"];
    mustOk(act(state, "a", { type: "kick_door" }));
    expect(state.dungeonDiscard).toEqual([]);
    expect(state.dungeonDeck).toHaveLength(1);
    expect(state.phase).toBe("trouble");
  });

  it("reshuffles the treasure discard on a win", () => {
    const state = makeState();
    player(state, "a").level = 5;
    state.treasureDeck = [];
    state.treasureDiscard = ["capacete-de-panela"];
    kick(state, "pombo-de-praca");
    passAll(state);
    expect(player(state, "a").hand).toEqual(["capacete-de-panela"]);
  });

  it("ends the game when the dungeon is exhausted: highest level wins", () => {
    const state = makeState();
    state.dungeonDeck = [];
    state.dungeonDiscard = [];
    player(state, "b").level = 4;
    const result = act(state, "a", { type: "kick_door" });
    expect(result.ok && result.events).toEqual([{ type: "game_over", winnerId: "b" }]);
    expect(state.phase).toBe("final");
    expect(state.winnerId).toBe("b");
  });

  it("exhaustion with a tie at the top has no winner (also via loot)", () => {
    const state = makeState();
    kick(state, "classe-brigao");
    state.dungeonDeck = [];
    state.dungeonDiscard = [];
    mustOk(act(state, "a", { type: "loot" }));
    expect(state.phase).toBe("final");
    expect(state.winnerId).toBeNull();
  });
});

describe("timeouts", () => {
  it("door -> kicks the door", () => {
    const state = makeState();
    stack(state, "dungeon", ["classe-brigao"]);
    handleTimeout(state, ctxWith());
    expect(state.phase).toBe("trouble");
  });

  it("trouble -> loots", () => {
    const state = makeState();
    kick(state, "classe-brigao");
    handleTimeout(state, ctxWith());
    expect(state.activeId).toBe("b");
  });

  it("final does nothing", () => {
    const state = makeState();
    state.phase = "final";
    expect(handleTimeout(state, ctxWith())).toEqual([]);
    expect(waitingOn(state)).toEqual([]);
  });
});

describe("waitingOn", () => {
  it("covers door, combat and flee", () => {
    const state = makeState();
    give(state, "b", ["maldicao-wifi-caiu"]);
    give(state, "c", ["maldicao-conta-de-luz"]);
    expect(waitingOn(state)).toEqual(["a"]);
    kick(state, "boleto-vencido");
    expect(waitingOn(state)).toEqual(["a", "b", "c"]);
    passAll(state);
    expect(waitingOn(state)).toEqual(["a"]);
  });

  it("includes the asked helper even after passing", () => {
    const state = makeState();
    give(state, "c", ["maldicao-wifi-caiu"]);
    kick(state, "boleto-vencido"); // b has nothing to play: auto-passed
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 0 }));
    expect(waitingOn(state)).toEqual(["a", "c", "b"]);
  });
});

describe("log", () => {
  it("is trimmed to LOG_LIMIT with increasing ids", () => {
    const state = makeState();
    for (let i = 0; i < 100; i++) {
      state.phase = "door";
      state.activeId = "a";
      kick(state, "classe-brigao");
      state.phase = "trouble";
      mustOk(act(state, "a", { type: "end_turn" }));
    }
    expect(state.log.length).toBeLessThanOrEqual(60);
    const ids = state.log.map((l) => l.id);
    expect(ids).toEqual([...ids].sort((x, y) => x - y));
  });
});

describe("parseInput", () => {
  it("accepts valid inputs", () => {
    expect(parseInput({ type: "ready" })).toEqual({ type: "ready" });
    expect(parseInput({ type: "equip", cardId: "x" })).toEqual({ type: "equip", cardId: "x" });
    expect(parseInput({ type: "sell", cardIds: ["a", "b"] })).toEqual({ type: "sell", cardIds: ["a", "b"] });
    expect(parseInput({ type: "ask_help", helperId: "b", share: 2 })).toEqual({ type: "ask_help", helperId: "b", share: 2 });
    expect(parseInput({ type: "answer_help", accept: false })).toEqual({ type: "answer_help", accept: false });
    expect(parseInput({ type: "play_card", cardId: "x" })).toEqual({ type: "play_card", cardId: "x" });
    expect(parseInput({ type: "play_card", cardId: "x", target: { kind: "monster", index: 1 } })).toEqual({
      type: "play_card",
      cardId: "x",
      target: { kind: "monster", index: 1 },
    });
    expect(parseInput({ type: "play_card", cardId: "x", target: { kind: "player", playerId: "p" } })).toEqual({
      type: "play_card",
      cardId: "x",
      target: { kind: "player", playerId: "p" },
    });
  });

  it("rejects malformed input", () => {
    const bad: unknown[] = [
      null,
      undefined,
      "ready",
      42,
      [],
      {},
      { type: "hack" },
      { type: "equip" },
      { type: "equip", cardId: "" },
      { type: "equip", cardId: 5 },
      { type: "equip", cardId: "x".repeat(65) },
      { type: "sell", cardIds: "a" },
      { type: "sell", cardIds: [1] },
      { type: "sell", cardIds: Array.from({ length: 21 }, (_, i) => `c${i}`) },
      { type: "charity", cardIds: [""] },
      { type: "ask_help", helperId: "b", share: -1 },
      { type: "ask_help", helperId: "b", share: 1.5 },
      { type: "ask_help", helperId: "b", share: 100 },
      { type: "ask_help", helperId: "b", share: "1" },
      { type: "ask_help", share: 1 },
      { type: "answer_help", accept: "yes" },
      { type: "play_card", cardId: "x", target: { kind: "monster", index: -1 } },
      { type: "play_card", cardId: "x", target: { kind: "monster", index: 1.2 } },
      { type: "play_card", cardId: "x", target: { kind: "monster", index: 20 } },
      { type: "play_card", cardId: "x", target: { kind: "player" } },
      { type: "play_card", cardId: "x", target: { kind: "alien" } },
      { type: "play_card", cardId: "x", target: "a" },
    ];
    for (const value of bad) expect(parseInput(value), JSON.stringify(value)).toBeNull();
  });

  it("drops unknown fields", () => {
    expect(parseInput({ type: "pass", admin: true })).toEqual({ type: "pass" });
  });
});

describe("auto-pass", () => {
  it("passes every non-fighter with nothing to play; the fighter always decides", () => {
    const state = makeState();
    player(state, "a").level = 5;
    give(state, "c", ["mod-bombado"]);
    kick(state, "pombo-de-praca");
    expect(state.combat?.passed).toEqual(["b"]);
    expect(waitingOn(state)).toEqual(["a", "c"]);
    mustOk(act(state, "c", { type: "pass" }));
    expect(state.phase).toBe("combat");
    mustOk(act(state, "a", { type: "pass" }));
    expect(state.combat).toBeNull();
  });

  it("level-up cards do not keep a seat in the window", () => {
    const state = makeState();
    give(state, "b", ["nivel-cashback"]);
    kick(state, "pombo-de-praca");
    expect(state.combat?.passed).toContain("b");
  });
});

describe("help counter", () => {
  function asked() {
    const state = makeState();
    player(state, "b").level = 9;
    give(state, "c", ["maldicao-wifi-caiu"]);
    kick(state, "boleto-vencido"); // 3 treasures
    mustOk(act(state, "a", { type: "ask_help", helperId: "b", share: 1 }));
    return state;
  }

  it("the helper asks for more and the fighter accepts", () => {
    const state = asked();
    expect(act(state, "b", { type: "counter_help", share: 1 }).ok).toBe(false);
    expect(act(state, "b", { type: "counter_help", share: 4 }).ok).toBe(false);
    mustOk(act(state, "b", { type: "counter_help", share: 2 }));
    expect(state.combat?.help).toMatchObject({ status: "countered", share: 2 });
    expect(waitingOn(state)).toContain("a");
    expect(act(state, "b", { type: "answer_counter", accept: true }).ok).toBe(false);
    mustOk(act(state, "a", { type: "answer_counter", accept: true }));
    expect(state.combat?.helperId).toBe("b");
    expect(state.combat?.help).toMatchObject({ status: "accepted", share: 2 });
  });

  it("refusing the counter cancels the help and allows asking again", () => {
    const state = asked();
    mustOk(act(state, "b", { type: "counter_help", share: 3 }));
    mustOk(act(state, "a", { type: "answer_counter", accept: false }));
    expect(state.combat?.help).toBeNull();
    mustOk(act(state, "a", { type: "ask_help", helperId: "c", share: 0 }));
  });

  it("an unanswered counter is dropped when the combat resolves", () => {
    const state = asked();
    mustOk(act(state, "b", { type: "counter_help", share: 2 }));
    mustOk(act(state, "c", { type: "pass" }));
    mustOk(act(state, "a", { type: "pass" }));
    expect(state.phase).toBe("flee");
    expect(state.combat?.helperId).toBeNull();
  });
});

describe("trades", () => {
  function setup() {
    const state = makeState();
    give(state, "a", ["capacete-de-panela", "mod-bombado"]);
    give(state, "b", ["pocao-feijoada", "nivel-cashback"]);
    player(state, "b").equipped = ["colete-de-isopor"];
    return state;
  }

  it("swaps cards secretly: everything received goes to the hand", () => {
    const state = setup();
    const logBefore = state.log.length;
    mustOk(act(state, "a", { type: "propose_trade", toId: "b", giveIds: ["capacete-de-panela"], wantIds: ["colete-de-isopor"], wantHandCount: 1 }));
    const offer = state.trades[0];
    expect(offer).toMatchObject({ fromId: "a", toId: "b" });
    expect(act(state, "b", { type: "answer_trade", tradeId: offer?.id ?? 0, accept: true, handCardIds: [] }).ok).toBe(false);
    mustOk(act(state, "b", { type: "answer_trade", tradeId: offer?.id ?? 0, accept: true, handCardIds: ["pocao-feijoada"] }));
    expect(player(state, "a").hand).toEqual(["mod-bombado", "colete-de-isopor", "pocao-feijoada"]);
    expect(player(state, "b").hand).toEqual(["nivel-cashback", "capacete-de-panela"]);
    expect(player(state, "b").equipped).toEqual([]);
    expect(state.trades).toEqual([]);
    expect(state.notices.a?.text).toContain("aceitou");
    expect(state.log.length).toBe(logBefore);
    expect(JSON.stringify(buildHostView(state))).not.toContain("aceitou");
  });

  it("refusing removes the offer and tells the proposer", () => {
    const state = setup();
    mustOk(act(state, "a", { type: "propose_trade", toId: "b", giveIds: ["mod-bombado"], wantIds: [], wantHandCount: 0 }));
    mustOk(act(state, "b", { type: "answer_trade", tradeId: state.trades[0]?.id ?? 0, accept: false, handCardIds: [] }));
    expect(state.trades).toEqual([]);
    expect(state.notices.a?.text).toContain("recusou");
  });

  it("validates ownership, the target and the phase", () => {
    const state = setup();
    const base = { type: "propose_trade" as const, toId: "b", giveIds: [] as string[], wantIds: [] as string[], wantHandCount: 0 };
    expect(act(state, "a", base).ok).toBe(false); // empty
    expect(act(state, "a", { ...base, giveIds: ["pocao-feijoada"] }).ok).toBe(false); // not mine
    expect(act(state, "a", { ...base, wantIds: ["pocao-feijoada"] }).ok).toBe(false); // not equipped
    expect(act(state, "a", { ...base, toId: "a", giveIds: ["mod-bombado"] }).ok).toBe(false);
    expect(act(state, "a", { ...base, wantHandCount: 3 }).ok).toBe(false);
    kick(state, "pombo-de-praca");
    expect(act(state, "a", { ...base, giveIds: ["mod-bombado"] }).ok).toBe(false); // combat
  });

  it("a new offer to the same player replaces the old one; stale offers cannot be accepted", () => {
    const state = setup();
    mustOk(act(state, "a", { type: "propose_trade", toId: "b", giveIds: ["mod-bombado"], wantIds: [], wantHandCount: 0 }));
    mustOk(act(state, "a", { type: "propose_trade", toId: "b", giveIds: ["capacete-de-panela"], wantIds: [], wantHandCount: 0 }));
    expect(state.trades).toHaveLength(1);
    player(state, "a").hand = [];
    const id = state.trades[0]?.id ?? 0;
    expect(act(state, "b", { type: "answer_trade", tradeId: id, accept: true, handCardIds: [] }).ok).toBe(false);
    mustOk(act(state, "a", { type: "cancel_trade", tradeId: id }));
    expect(state.trades).toEqual([]);
  });
});

describe("charity", () => {
  it("names the lowest-level others, or nobody when the giver is the lowest", () => {
    const state = makeState();
    player(state, "a").level = 4;
    player(state, "b").level = 2;
    player(state, "c").level = 2;
    expect(charityRecipients(state)).toEqual(["b", "c"]);
    player(state, "a").level = 2;
    expect(charityRecipients(state)).toEqual([]);
  });

  it("passes the turn by itself once the hand fits", () => {
    const state = makeState();
    state.phase = "charity";
    give(state, "a", ["capacete-de-panela", "colete-de-isopor", "chinelo-de-dedo", "mod-bombado", "mod-soninho", "geladeira-nas-costas"]);
    mustOk(act(state, "a", { type: "equip", cardId: "geladeira-nas-costas" }));
    expect(state.activeId).toBe("b");
    expect(state.phase).toBe("door");
  });
});

describe("wandering", () => {
  it("both the wandering card and the monster offer the action", () => {
    const state = makeState();
    give(state, "b", ["monstro-penetra", "barata-voadora"]);
    kick(state, "pombo-de-praca");
    const b = player(state, "b");
    expect(cardActions(state, b, getCard("monstro-penetra"))).toContain("wandering");
    expect(cardActions(state, b, getCard("barata-voadora"))).toContain("wandering");
    mustOk(act(state, "b", { type: "play_card", cardId: "barata-voadora" }));
    expect(state.combat?.monsters.map((m) => m.cardId)).toEqual(["pombo-de-praca", "barata-voadora"]);
    expect(b.hand).toEqual([]);
  });
});

describe("piggy bank on death", () => {
  it("is kept", () => {
    const state = makeState();
    player(state, "a").savings = 700;
    applyEffects(state, "a", [{ type: "death" }], ctxWith());
    expect(player(state, "a").dead).toBe(true);
    expect(player(state, "a").savings).toBe(700);
  });
});
