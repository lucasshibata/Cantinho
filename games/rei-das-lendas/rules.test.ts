/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known monsters */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { buildDeckIds } from "./cards";
import { MARKET_SIZE, SWEEP_COST, WIN_FAME, WINNER_BONUS, YIELD_MS } from "./constants";
import {
  applyInput,
  closeYield,
  createInitialState,
  finalScores,
  parseInput,
  removeSeat,
  startFirstTurn,
  type Result,
} from "./rules";
import { allCards, giveCard, makeCtx, newState, putInMarket, setDice } from "./test-helpers";
import type { Face, GameEvent, Input, State } from "./types";

function started(seats: string[], seed = 1): State {
  const s = newState(seats, seed);
  startFirstTurn(s, { now: 0 });
  return s;
}

function act(s: State, id: string, input: Input, now = 0): GameEvent[] {
  const r: Result = applyInput(s, id, input, makeCtx({ now }));
  if (!r.ok) throw new Error(`refused: ${r.error}`);
  return r.events;
}

function refused(s: State, id: string, input: Input): string {
  const r = applyInput(s, id, input, makeCtx());
  if (r.ok) throw new Error("expected a refusal");
  return r.error;
}

const resolveWith = (s: State, id: string, faces: Face[], now = 0): GameEvent[] => {
  setDice(s, faces);
  return act(s, id, { type: "resolve" }, now);
};

describe("setup", () => {
  it("builds monsters, deck and market", () => {
    const s = createInitialState([{ id: "a" }, { id: "b" }, { id: "c" }], seededRandom(2));
    expect(s.seatIds).toEqual(["a", "b", "c"]);
    expect(s.turnId).toBe("a");
    expect(s.spotCount).toBe(1);
    expect(s.phase).toBe("rolling");
    expect(s.turnNo).toBe(0);
    expect(new Set(Object.values(s.monsters).map((m) => m.monsterIndex)).size).toBe(3);
    expect(s.monsters["a"]).toMatchObject({ hp: 10, maxHp: 10, fame: 0, energy: 0, alive: true });
    expect(s.market).toHaveLength(MARKET_SIZE);
    expect(s.market.every((c) => c !== null)).toBe(true);
    expect(allCards(s).sort()).toEqual(buildDeckIds().sort());
  });

  it("opens two spots from 5 seats", () => {
    expect(newState(["a", "b", "c", "d"]).spotCount).toBe(1);
    expect(newState(["a", "b", "c", "d", "e"]).spotCount).toBe(2);
  });

  it("startFirstTurn starts turn 1 once", () => {
    const s = newState(["a", "b"]);
    const events = startFirstTurn(s, { now: 0 });
    expect(events).toEqual([{ type: "turn_start", playerId: "a", turnNo: 1, centerFame: 0 }]);
    expect(s).toMatchObject({ turnNo: 1, round: 1, rollsUsed: 0, rollsMax: 3 });
    expect(s.dice).toHaveLength(6);
    expect(startFirstTurn(s, { now: 0 })).toEqual([]);
  });
});

describe("rolling", () => {
  it("first roll rolls everything, later ones roll only the marked dice, the last resolves", () => {
    const s = started(["a", "b", "c"]);
    expect(refused(s, "b", { type: "roll" })).toBe("Não é a sua vez");
    expect(refused(s, "a", { type: "mark", index: 0, reroll: true })).toMatch(/marcar/);
    expect(refused(s, "a", { type: "resolve" })).toMatch(/primeiro/);
    const first = act(s, "a", { type: "roll" });
    expect(first[0]).toMatchObject({
      type: "rolled",
      rolledIndexes: [0, 1, 2, 3, 4, 5],
      rollsLeft: 2,
    });
    expect(s.dice.every((d) => d.face !== null)).toBe(true);
    expect(s.dice.every((d) => !d.reroll)).toBe(true);
    // Nothing marked: every die stays, so there is nothing to roll.
    expect(refused(s, "a", { type: "roll" })).toMatch(/trocar/);
    act(s, "a", { type: "mark", index: 2, reroll: true });
    act(s, "a", { type: "mark", index: 4, reroll: true });
    act(s, "a", { type: "mark", index: 4, reroll: true });
    act(s, "a", { type: "mark", index: 5, reroll: true });
    act(s, "a", { type: "mark", index: 5, reroll: false });
    const stay = [0, 1, 3, 5].map((i) => s.dice[i]!.face);
    const second = act(s, "a", { type: "roll" });
    expect(second[0]).toMatchObject({ rolledIndexes: [2, 4], rollsLeft: 1 });
    expect([0, 1, 3, 5].map((i) => s.dice[i]!.face)).toEqual(stay);
    expect(s.dice.every((d) => !d.reroll)).toBe(true);
    act(s, "a", { type: "mark", index: 0, reroll: true });
    const third = act(s, "a", { type: "roll" });
    expect(third.map((e) => e.type).slice(0, 2)).toEqual(["rolled", "resolved"]);
    expect(refused(s, "a", { type: "roll" })).toBeTruthy();
    expect(["buying", "yield"]).toContain(s.phase);
  });

  it("refuses to roll when no die is marked, and unknown dice", () => {
    const s = started(["a", "b"]);
    act(s, "a", { type: "roll" });
    expect(refused(s, "a", { type: "roll" })).toMatch(/trocar/);
    expect(refused(s, "a", { type: "mark", index: 9, reroll: true })).toMatch(/não existe/);
  });

  it("extra die and extra roll cards change the turn setup", () => {
    const s = newState(["a", "b"]);
    giveCard(s, "a", "cabeca-extra");
    giveCard(s, "a", "ampulheta-de-cronos");
    startFirstTurn(s, { now: 0 });
    expect(s.dice).toHaveLength(7);
    expect(s.rollsMax).toBe(4);
  });
});

describe("resolution", () => {
  it("scores number triples, energy and healing outside", () => {
    const s = started(["a", "b", "c"]);
    s.monsters["a"]!.hp = 5;
    const events = resolveWith(s, "a", ["2", "2", "2", "2", "heart", "energy"]);
    expect(s.monsters["a"]).toMatchObject({ fame: 3 + 1, hp: 6, energy: 1 });
    expect(events.find((e) => e.type === "resolved")).toMatchObject({
      resolution: { seq: 1, fame: 3, healed: 1, energy: 1, smash: 0, hits: [], fromSpot: false },
    });
  });

  it("hearts do not heal inside a spot; card bonuses apply", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "a";
    s.monsters["a"]!.hp = 5;
    giveCard(s, "a", "centelha-divina");
    giveCard(s, "a", "pergaminho-antigo");
    resolveWith(s, "a", ["1", "1", "1", "heart", "heart", "energy"]);
    expect(s.monsters["a"]).toMatchObject({ hp: 5, energy: 2, fame: 2 });
  });

  it("an attack from outside hits the occupant and asks it to leave or stay", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "b";
    const events = resolveWith(s, "a", ["smash", "smash", "1", "2", "3", "heart"], 1000);
    expect(s.monsters["b"]!.hp).toBe(8);
    expect(s.phase).toBe("yield");
    expect(s.pendingYield).toMatchObject({
      attackerId: "a",
      askedIds: ["b"],
      deadline: 1000 + YIELD_MS,
    });
    expect(events.map((e) => e.type)).toContain("yield_asked");
    expect(refused(s, "a", { type: "end_turn" })).toBeTruthy();
    expect(refused(s, "c", { type: "yield", leave: true })).toMatch(/não precisa/);
    const answered = act(s, "b", { type: "yield", leave: true });
    expect(answered).toContainEqual({
      type: "yield_answered",
      playerId: "b",
      leave: true,
      spot: "olimpo",
    });
    expect(refused(s, "b", { type: "yield", leave: false })).toBeTruthy();
    expect(s.spots.olimpo).toBe("a");
    expect(s.phase).toBe("buying");
    expect(s.monsters["a"]!.fame).toBe(1);
  });

  it("staying keeps the spot and the attacker stays outside; answers close on timeout", () => {
    const s = started(["a", "b", "c", "d"]);
    s.spots.olimpo = "b";
    resolveWith(s, "a", ["smash", "1", "1", "2", "3", "heart"]);
    expect(s.phase).toBe("yield");
    act(s, "b", { type: "yield", leave: false });
    expect(s.spots.olimpo).toBe("b");
    expect(s.monsters["a"]!.fame).toBe(0);
    expect(s.phase).toBe("buying");

    const t = started(["a", "b", "c"]);
    t.spots.olimpo = "b";
    resolveWith(t, "a", ["smash", "1", "1", "2", "3", "heart"]);
    closeYield(t, { now: 99999 });
    expect(t.phase).toBe("buying");
    expect(t.spots.olimpo).toBe("b");
    expect(closeYield(t, { now: 0 })).toEqual([]);
  });

  it("an attack from inside hits everybody outside with no prompt", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "a";
    giveCard(s, "a", "garras-de-bronze");
    resolveWith(s, "a", ["smash", "smash", "1", "2", "3", "heart"]);
    expect(s.monsters["b"]!.hp).toBe(7);
    expect(s.monsters["c"]!.hp).toBe(7);
    expect(s.phase).toBe("buying");
  });

  it("armor blocks a hit and no prompt follows", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "b";
    giveCard(s, "b", "escamas-de-dragao");
    resolveWith(s, "a", ["smash", "1", "1", "2", "3", "heart"]);
    expect(s.monsters["b"]!.hp).toBe(10);
    expect(s.lastResolution!.hits[0]).toMatchObject({ amount: 0, blocked: true });
    expect(s.phase).toBe("buying");
    expect(s.spots.olimpo).toBe("b");
  });

  it("an empty Olimpo is taken at the end of the resolution; with two spots, the Santuário", () => {
    const s = started(["a", "b", "c"]);
    resolveWith(s, "a", ["1", "1", "2", "2", "3", "3"]);
    expect(s.spots.olimpo).toBe("a");
    expect(s.monsters["a"]!.fame).toBe(1);

    const t = started(["a", "b", "c", "d", "e"]);
    t.spots.olimpo = "b";
    resolveWith(t, "a", ["1", "1", "2", "2", "3", "3"]);
    expect(t.spots).toEqual({ olimpo: "b", santuario: "a" });
  });

  it("a monster in the Santuário never moves to the Olimpo by itself", () => {
    const s = started(["a", "b", "c", "d", "e"]);
    s.spots.santuario = "a";
    resolveWith(s, "a", ["1", "1", "2", "2", "3", "3"]);
    expect(s.spots).toEqual({ olimpo: null, santuario: "a" });
  });

  it("knocking out several monsters at once shares the batch; the last one standing wins", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "a";
    s.monsters["b"]!.hp = 2;
    s.monsters["c"]!.hp = 1;
    const events = resolveWith(s, "a", ["smash", "smash", "1", "2", "3", "heart"]);
    expect(s.monsters["b"]!.outOrder).toBe(1);
    expect(s.monsters["c"]!.outOrder).toBe(1);
    expect(s.phase).toBe("final");
    expect(s.endReason).toBe("last_standing");
    expect(s.winnerIds).toEqual(["a"]);
    expect(events.at(-1)).toMatchObject({ type: "game_over", reason: "last_standing" });
    expect(refused(s, "a", { type: "roll" })).toMatch(/acabou/);
  });

  it("victory by fame; winners are the highest among those who reached it", () => {
    const s = started(["a", "b", "c"]);
    s.monsters["a"]!.fame = WIN_FAME - 1;
    resolveWith(s, "a", ["1", "1", "1", "2", "3", "heart"]);
    expect(s.phase).toBe("final");
    expect(s.endReason).toBe("fame");
    expect(s.winnerIds).toEqual(["a"]);
  });

  it("starting the turn inside a spot gives fame and may win", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "b";
    s.monsters["b"]!.fame = WIN_FAME - 2;
    act(s, "a", { type: "roll" });
    s.phase = "buying";
    act(s, "a", { type: "end_turn" });
    expect(s.turnId).toBe("b");
    expect(s.phase).toBe("final");
    expect(s.winnerIds).toEqual(["b"]);
  });

  it("damage_others that kills everybody else ends the match as last standing", () => {
    const s = started(["a", "b", "c"]);
    s.monsters["b"]!.hp = 2;
    s.monsters["c"]!.hp = 2;
    s.monsters["a"]!.energy = 4;
    s.phase = "buying";
    putInMarket(s, 0, "chuva-de-flechas");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["b"]!.outOrder).toBe(1);
    expect(s.monsters["c"]!.outOrder).toBe(1);
    expect(s.endReason).toBe("last_standing");
    expect(s.winnerIds).toEqual(["a"]);
  });
});

describe("buying", () => {
  function buying(): State {
    const s = started(["a", "b", "c"]);
    s.phase = "buying";
    return s;
  }

  it("pays, refills the slot and keeps a keep card", () => {
    const s = buying();
    putInMarket(s, 1, "bolsa-de-hermes");
    s.monsters["a"]!.energy = 5;
    const deckBefore = s.deck.length;
    expect(refused(s, "b", { type: "buy", slot: 1 })).toBeTruthy();
    const events = act(s, "a", { type: "buy", slot: 1 });
    expect(events[0]).toEqual({ type: "bought", playerId: "a", cardId: "bolsa-de-hermes" });
    expect(s.monsters["a"]!.energy).toBe(2);
    expect(s.monsters["a"]!.cards.map((c) => c.split("#")[0])).toEqual(["bolsa-de-hermes"]);
    expect(s.deck.length).toBe(deckBefore - 1);
    expect(s.market[1]).not.toBeNull();
    expect(allCards(s).sort()).toEqual(buildDeckIds().sort());
  });

  it("refuses without energy; the discount lowers the price", () => {
    const s = buying();
    putInMarket(s, 0, "canto-do-bardo");
    s.monsters["a"]!.energy = 2;
    expect(refused(s, "a", { type: "buy", slot: 0 })).toMatch(/Energia/);
    giveCard(s, "a", "bolsa-de-hermes");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["a"]!.energy).toBe(0);
    expect(s.monsters["a"]!.fame).toBe(2);
    expect(s.discard.some((c) => c.startsWith("canto-do-bardo"))).toBe(true);
  });

  it("an empty slot (deck out) cannot be bought", () => {
    const s = buying();
    s.market[2] = null;
    expect(refused(s, "a", { type: "buy", slot: 2 })).toMatch(/carta/);
    putInMarket(s, 0, "canto-do-bardo");
    s.discard.push(...s.deck);
    s.deck = [];
    s.monsters["a"]!.energy = 9;
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.market[0]).toBeNull();
  });

  it("max_hp card raises max life and heals", () => {
    const s = buying();
    s.monsters["a"]!.hp = 5;
    s.monsters["a"]!.energy = 4;
    putInMarket(s, 0, "coracao-de-gigante");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["a"]).toMatchObject({ maxHp: 12, hp: 7 });
  });

  it("damage_others hits everybody else, armor works, no prompt", () => {
    const s = buying();
    giveCard(s, "b", "escamas-de-dragao");
    s.monsters["a"]!.energy = 9;
    putInMarket(s, 0, "chuva-de-flechas");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["b"]!.hp).toBe(8);
    expect(s.monsters["c"]!.hp).toBe(8);
    expect(s.monsters["a"]!.hp).toBe(10);
    expect(s.phase).toBe("buying");
  });

  it("fame_swing, heal inside a spot, take_center and fame_self_damage", () => {
    const s = buying();
    s.monsters["a"]!.energy = 20;
    s.monsters["b"]!.fame = 3;
    putInMarket(s, 0, "intriga-dos-deuses");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["a"]!.fame).toBe(1);
    expect(s.monsters["b"]!.fame).toBe(2);
    expect(s.monsters["c"]!.fame).toBe(0);

    s.spots.olimpo = "b";
    putInMarket(s, 0, "invasao-da-olimpo");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.spots.olimpo).toBe("a");
    expect(s.monsters["a"]!.fame).toBe(2);
    putInMarket(s, 0, "invasao-da-olimpo");
    expect(s.market[0]).toMatch(/^invasao/);
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.spots.olimpo).toBe("a");

    s.monsters["a"]!.hp = 5;
    putInMarket(s, 1, "nectar-dos-deuses");
    act(s, "a", { type: "buy", slot: 1 });
    expect(s.monsters["a"]!.hp).toBe(10);

    const before = s.monsters["a"]!.fame;
    putInMarket(s, 2, "desafio-aos-titas");
    act(s, "a", { type: "buy", slot: 2 });
    expect(s.monsters["a"]).toMatchObject({ fame: before + 2, hp: 8 });
  });

  it("take_center from the Santuário empties it", () => {
    const s = started(["a", "b", "c", "d", "e"]);
    s.phase = "buying";
    s.spots.santuario = "a";
    s.spots.olimpo = "b";
    s.monsters["a"]!.energy = 5;
    putInMarket(s, 0, "invasao-da-olimpo");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.spots).toEqual({ olimpo: "a", santuario: null });
  });

  it("a buyer knocked out by its own card loses the turn", () => {
    const s = buying();
    s.monsters["a"]!.hp = 2;
    s.monsters["a"]!.energy = 5;
    putInMarket(s, 0, "desafio-aos-titas");
    act(s, "a", { type: "buy", slot: 0 });
    expect(s.monsters["a"]!.alive).toBe(false);
    expect(s.turnId).toBe("b");
    expect(s.phase).toBe("rolling");
    expect(allCards(s).sort()).toEqual(buildDeckIds().sort());
  });

  it("sweep costs energy, discards the market and deals new cards", () => {
    const s = buying();
    const old = [...s.market];
    expect(refused(s, "a", { type: "sweep" })).toMatch(/Energia/);
    s.monsters["a"]!.energy = SWEEP_COST + 1;
    giveCard(s, "a", "bolsa-de-hermes");
    act(s, "a", { type: "sweep" });
    expect(s.monsters["a"]!.energy).toBe(1);
    expect(s.discard).toEqual(expect.arrayContaining(old as string[]));
    expect(s.market.every((c) => c !== null && !old.includes(c))).toBe(true);
    expect(allCards(s).sort()).toEqual(buildDeckIds().sort());
  });

  it("end_turn gives savings fame and passes to the next living seat", () => {
    const s = buying();
    giveCard(s, "a", "tesouro-do-dragao");
    s.monsters["a"]!.energy = 6;
    s.monsters["b"]!.alive = false;
    s.monsters["b"]!.outOrder = 1;
    s.outCount = 1;
    act(s, "a", { type: "end_turn" });
    expect(s.monsters["a"]!.fame).toBe(1);
    expect(s.turnId).toBe("c");
    expect(s.turnNo).toBe(2);
    expect(s.round).toBe(1);
    act(s, "c", { type: "roll" });
    s.phase = "buying";
    act(s, "c", { type: "end_turn" });
    expect(s.turnId).toBe("a");
    expect(s.round).toBe(2);
  });

  it("buying is refused while rolling and rolling while buying", () => {
    const s = started(["a", "b"]);
    expect(refused(s, "a", { type: "buy", slot: 0 })).toBeTruthy();
    expect(refused(s, "a", { type: "end_turn" })).toBeTruthy();
    s.phase = "buying";
    expect(refused(s, "a", { type: "roll" })).toBeTruthy();
    expect(refused(s, "a", { type: "resolve" })).toBeTruthy();
  });
});

describe("turn start", () => {
  it("regen and fame_start_outside work outside the spots only", () => {
    const s = newState(["a", "b", "c"]);
    giveCard(s, "b", "renascer-das-cinzas");
    giveCard(s, "b", "poemas-epicos");
    s.monsters["b"]!.hp = 5;
    startFirstTurn(s, { now: 0 });
    s.phase = "buying";
    act(s, "a", { type: "end_turn" });
    expect(s.monsters["b"]).toMatchObject({ hp: 6, fame: 1 });
    s.phase = "buying";
    s.spots.olimpo = "c";
    act(s, "b", { type: "end_turn" });
    expect(s.monsters["c"]!.fame).toBe(2);
  });

  it("the Santuário closes when 4 or fewer monsters are alive", () => {
    const s = started(["a", "b", "c", "d", "e"]);
    s.spots.santuario = "c";
    s.monsters["e"]!.alive = false;
    s.monsters["e"]!.outOrder = 1;
    s.outCount = 1;
    s.phase = "buying";
    act(s, "a", { type: "end_turn" });
    expect(s.spotCount).toBe(1);
    expect(s.spots.santuario).toBeNull();
  });
});

describe("leaving", () => {
  it("removeSeat on turn passes the turn and frees the spot", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "a";
    const card = giveCard(s, "a", "cabeca-extra");
    removeSeat(s, "a");
    expect(s.monsters["a"]).toMatchObject({ removed: true, alive: false });
    expect(s.spots.olimpo).toBeNull();
    expect(s.discard).toContain(card);
    expect(s.turnId).toBe("b");
    expect(removeSeat(s, "a")).toEqual([]);
  });

  it("removeSeat until one remains ends the match; removed seats never win", () => {
    const s = started(["a", "b", "c"]);
    removeSeat(s, "a");
    removeSeat(s, "b");
    expect(s.phase).toBe("final");
    expect(s.winnerIds).toEqual(["c"]);
    expect(finalScores(s, ["a", "b", "c"])).toEqual({ c: WINNER_BONUS });
  });

  it("a removed asked monster no longer blocks the prompt", () => {
    const s = started(["a", "b", "c", "d", "e"]);
    s.spots.olimpo = "b";
    s.spots.santuario = "c";
    resolveWith(s, "a", ["smash", "1", "1", "2", "3", "heart"]);
    expect(s.pendingYield!.askedIds).toEqual(["b", "c"]);
    act(s, "b", { type: "yield", leave: true });
    removeSeat(s, "c");
    expect(s.phase).toBe("buying");
    expect(s.spots.olimpo).toBe("a");
  });

  it("the attacker leaving during the prompt closes it and passes the turn", () => {
    const s = started(["a", "b", "c"]);
    s.spots.olimpo = "b";
    resolveWith(s, "a", ["smash", "1", "1", "2", "3", "heart"]);
    removeSeat(s, "a");
    expect(s.pendingYield).toBeNull();
    expect(s.phase).toBe("rolling");
    expect(s.turnId).toBe("b");
    expect(s.spots.olimpo).toBe("b");
  });

  it("finalScores: fame plus the winner bonus", () => {
    const s = started(["a", "b"]);
    s.monsters["a"]!.fame = 7;
    s.monsters["b"]!.fame = 4;
    s.winnerIds = ["b"];
    expect(finalScores(s, ["a", "b"])).toEqual({ a: 7, b: 4 + WINNER_BONUS });
  });
});

describe("parseInput", () => {
  it("accepts valid inputs", () => {
    expect(parseInput({ type: "roll" })).toEqual({ type: "roll" });
    expect(parseInput({ type: "mark", index: 3, reroll: false })).toEqual({
      type: "mark",
      index: 3,
      reroll: false,
    });
    expect(parseInput({ type: "yield", leave: true })).toEqual({ type: "yield", leave: true });
    expect(parseInput({ type: "buy", slot: 2 })).toEqual({ type: "buy", slot: 2 });
    for (const type of ["resolve", "sweep", "end_turn"])
      expect(parseInput({ type })).toEqual({ type });
  });

  it("rejects everything else", () => {
    for (const raw of [
      null,
      "roll",
      42,
      {},
      { type: "nope" },
      { type: "mark", index: -1, reroll: true },
      { type: "mark", index: 10, reroll: true },
      { type: "mark", index: 1.5, reroll: true },
      { type: "mark", index: 1, reroll: "yes" },
      { type: "keep", index: 1, kept: true },
      { type: "yield", leave: 1 },
      { type: "buy", slot: 3 },
      { type: "buy", slot: -1 },
      { type: "buy", slot: "0" },
    ]) {
      expect(parseInput(raw)).toBeNull();
    }
  });
});
