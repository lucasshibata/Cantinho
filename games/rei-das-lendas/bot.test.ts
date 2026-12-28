/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { describe, expect, it } from "vitest";
import { chooseBotInput, decideBot } from "./bot";
import { MARKET_SIZE } from "./constants";
import type { Die, Face, Input, Monster, Phase, State } from "./types";

const seed = () => 0.9; // above every random threshold: no noise, no greedy, no sweep

function monster(playerId: string, patch: Partial<Monster> = {}): Monster {
  return {
    playerId,
    monsterIndex: 0,
    hp: 10,
    maxHp: 10,
    fame: 0,
    energy: 0,
    cards: [],
    alive: true,
    removed: false,
    outOrder: null,
    ...patch,
  };
}

/** `marked`: indexes already marked to be rolled again ("trocar"). */
function dice(faces: (Face | null)[], marked: number[] = []): Die[] {
  return faces.map((face, i) => ({ face, reroll: marked.includes(i) }));
}

/** Applies the bot's `mark` inputs until it decides to roll or resolve; returns that input. */
function settle(s: State): Input | null {
  for (let step = 0; step < 20; step++) {
    const input = chooseBotInput(s, "a", seed);
    if (input?.type !== "mark") return input;
    s.dice[input.index]!.reroll = input.reroll;
  }
  throw new Error("bot kept marking forever");
}

const markedIndexes = (s: State) => s.dice.flatMap((d, i) => (d.reroll ? [i] : []));

function makeState(patch: Partial<State> = {}): State {
  return {
    phase: "rolling" as Phase,
    pick: null,
    turnNo: 1,
    round: 1,
    seatIds: ["a", "b"],
    turnId: "a",
    monsters: { a: monster("a"), b: monster("b") },
    spots: { olimpo: null, santuario: null },
    spotCount: 1,
    dice: dice([null, null, null, null, null, null]),
    rollsUsed: 0,
    rollsMax: 3,
    deck: [],
    market: Array.from({ length: MARKET_SIZE }, () => null),
    discard: [],
    pendingYield: null,
    lastResolution: null,
    resolutionSeq: 0,
    feed: [],
    winnerIds: [],
    endReason: null,
    autopilotIds: [],
    autopilotNoticeIds: [],
    outCount: 0,
    ...patch,
  };
}

describe("rei-das-lendas bot", () => {
  it("rolls at the start of the turn", () => {
    expect(chooseBotInput(makeState(), "a", seed)).toEqual({ type: "roll" });
  });

  it("does nothing out of turn", () => {
    expect(chooseBotInput(makeState(), "b", seed)).toBeNull();
    expect(decideBot(makeState(), "b", seed)).toBeNull();
  });

  it("keeps smashes while inside the Olimpo (marks the rest to swap)", () => {
    const s = makeState({
      spots: { olimpo: "a", santuario: null },
      dice: dice(["smash", "1", "heart", "smash", "2", "energy"]),
      rollsUsed: 1,
    });
    expect(chooseBotInput(s, "a", seed)).toEqual({ type: "mark", index: 1, reroll: true });
    expect(settle(s)).toEqual({ type: "roll" });
    expect(markedIndexes(s)).toEqual([1, 2, 4, 5]);
  });

  it("keeps hearts with low hp outside, and swaps the rest", () => {
    const s = makeState({
      monsters: { a: monster("a", { hp: 3 }), b: monster("b") },
      dice: dice(["heart", "1", "2", "heart", "1", "energy"]),
      rollsUsed: 1,
    });
    expect(settle(s)).toEqual({ type: "roll" });
    expect(markedIndexes(s)).toEqual([1, 2, 4, 5]);
  });

  it("unmarks a die it wants to keep", () => {
    const s = makeState({
      spots: { olimpo: "a", santuario: null },
      dice: dice(["smash", "1", "2", "3", "1", "energy"], [0]),
      rollsUsed: 1,
    });
    expect(chooseBotInput(s, "a", seed)).toEqual({ type: "mark", index: 0, reroll: false });
  });

  it("resolves when there is nothing to swap or no rolls are left", () => {
    const all = makeState({
      spots: { olimpo: "a", santuario: null },
      dice: dice(["smash", "smash", "smash", "smash", "smash", "smash"]),
      rollsUsed: 2,
    });
    expect(chooseBotInput(all, "a", seed)).toEqual({ type: "resolve" });
    const last = makeState({ dice: dice(["1", "2", "3", "1", "2", "3"]), rollsUsed: 3 });
    expect(chooseBotInput(last, "a", seed)).toEqual({ type: "resolve" });
  });

  it("keeps a number triple", () => {
    const s = makeState({ dice: dice(["2", "2", "2", "1", "3", "smash"]), rollsUsed: 2 });
    expect(settle(s)).toEqual({ type: "roll" });
    expect(markedIndexes(s)).not.toContain(0);
    expect(markedIndexes(s)).not.toContain(1);
    expect(markedIndexes(s)).not.toContain(2);
    expect(markedIndexes(s)).toContain(3);
  });

  describe("yield", () => {
    const yieldState = (hp: number, fame = 0): State =>
      makeState({
        phase: "yield",
        turnId: "b",
        monsters: { a: monster("a", { hp, fame }), b: monster("b") },
        spots: { olimpo: "a", santuario: null },
        pendingYield: { attackerId: "b", askedIds: ["a"], answers: {} },
      });

    it("leaves with low hp", () => {
      expect(chooseBotInput(yieldState(4), "a", seed)).toEqual({ type: "yield", leave: true });
    });

    it("stays with high hp", () => {
      expect(chooseBotInput(yieldState(9), "a", seed)).toEqual({ type: "yield", leave: false });
    });

    it("stays near victory while hp is fine", () => {
      expect(chooseBotInput(yieldState(4, 18), "a", seed)).toEqual({ type: "yield", leave: false });
    });

    it("does not answer twice or when not asked", () => {
      const s = yieldState(4);
      s.pendingYield!.answers = { a: false };
      expect(chooseBotInput(s, "a", seed)).toBeNull();
      expect(chooseBotInput(yieldState(4), "b", seed)).toBeNull();
    });
  });

  describe("buying", () => {
    const buying = (energy: number, market: (string | null)[], cards: string[] = []): State =>
      makeState({
        phase: "buying",
        rollsUsed: 2,
        monsters: { a: monster("a", { energy, cards }), b: monster("b") },
        market,
      });

    it("buys the best card it can pay", () => {
      const s = buying(4, ["canto-do-bardo#1", "profecia-do-oraculo#1", "cabeca-extra#1"]);
      expect(chooseBotInput(s, "a", seed)).toEqual({ type: "buy", slot: 0 }); // profecia-do-oraculo costs 5: out of reach
    });

    it("uses the Bolsa de Hermes discount", () => {
      const s = buying(4, [null, "profecia-do-oraculo#1", null], ["bolsa-de-hermes#1"]);
      expect(chooseBotInput(s, "a", seed)).toEqual({ type: "buy", slot: 1 });
    });

    it("ends the turn when nothing is affordable", () => {
      const s = buying(1, ["profecia-do-oraculo#1", null, null]);
      expect(chooseBotInput(s, "a", seed)).toEqual({ type: "end_turn" });
    });

    it("does not buy a heal at full health", () => {
      const s = buying(5, ["ambrosia#1", null, null]);
      expect(chooseBotInput(s, "a", seed)).toEqual({ type: "end_turn" });
    });
  });

  it("plans with a stable key and positive delay", () => {
    const s = makeState();
    const a = decideBot(s, "a", seed)!;
    const b = decideBot(s, "a", seed)!;
    expect(a.key).toBe(b.key);
    expect(a.delayMs).toBe(b.delayMs);
    expect(a.delayMs).toBeGreaterThan(0);
    s.rollsUsed = 1;
    s.dice = dice(["1", "2", "3", "1", "2", "3"]);
    expect(decideBot(s, "a", seed)!.key).not.toBe(a.key);
  });

  it("leaves the last roll on the table: the server resolves it", () => {
    const s = makeState({ dice: dice(["1", "2", "3", "1", "2", "3"]), rollsUsed: 3 });
    expect(decideBot(s, "a", seed)).toBeNull();
  });

  it("never reads the deck", () => {
    const base = makeState({
      phase: "buying",
      market: ["profecia-do-oraculo#1", null, null],
      monsters: { a: monster("a", { energy: 9 }), b: monster("b") },
    });
    const guarded = new Proxy(base, {
      get(target, prop, receiver) {
        if (prop === "deck") throw new Error("bot read the deck");
        return Reflect.get(target, prop, receiver) as unknown;
      },
    });
    expect(() => decideBot(guarded, "a", seed)).not.toThrow();
    const rolling = new Proxy(makeState(), {
      get(target, prop, receiver) {
        if (prop === "deck") throw new Error("bot read the deck");
        return Reflect.get(target, prop, receiver) as unknown;
      },
    });
    expect(() => decideBot(rolling, "a", seed)).not.toThrow();
  });
});
