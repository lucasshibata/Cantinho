import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { buildDeck, FULL_DECK_SIZE } from "./deck";
import {
  allCards,
  applyInput,
  createInitialState,
  handLimit,
  nextSeat,
  parseInput,
  removeSeat,
  startRound,
} from "./rules";
import { cards, makeCtx, playingState } from "./test-helpers";
import type { Input, State } from "./types";

function apply(state: State, id: string, input: Input, ctx = makeCtx()) {
  const r = applyInput(state, id, input, ctx);
  if (!r.ok) throw new Error(r.error);
  return r.events;
}

describe("deck", () => {
  it("has 57 cards with unique ids; no reverse for two players", () => {
    const deck = buildDeck(true);
    expect(deck).toHaveLength(FULL_DECK_SIZE);
    expect(new Set(deck.map((c) => c.id)).size).toBe(57);
    expect(deck.filter((c) => c.kind === "wild")).toHaveLength(3);
    expect(deck.filter((c) => c.kind === "skip")).toHaveLength(2);
    expect(deck.filter((c) => c.kind === "reverse")).toHaveLength(2);
    expect(deck.filter((c) => c.kind === "number")).toHaveLength(50);
    expect(buildDeck(false)).toHaveLength(55);
  });
});

describe("setup and deal", () => {
  it("deals 6 cards (5 with six seats) and keeps every card", () => {
    const four = createInitialState(["a", "b", "c", "d"].map((id) => ({ id })), seededRandom(1));
    startRound(four, makeCtx());
    for (const id of four.seatIds) expect(four.hands[id]).toHaveLength(6);
    expect(four.drawPile).toHaveLength(57 - 24);
    const six = createInitialState(["a", "b", "c", "d", "e", "f"].map((id) => ({ id })), seededRandom(1));
    startRound(six, makeCtx());
    expect(handLimit(six)).toBe(5);
    for (const id of six.seatIds) expect(six.hands[id]).toHaveLength(5);
    expect(allCards(six)).toHaveLength(57);
  });

  it("two players: no reverse, 10 set aside and they return next round", () => {
    const s = createInitialState([{ id: "a" }, { id: "b" }], seededRandom(2));
    const ctx = makeCtx();
    startRound(s, ctx);
    expect(allCards(s)).toHaveLength(55);
    expect(allCards(s).some((c) => c.kind === "reverse")).toBe(false);
    expect(s.setAside).toHaveLength(10);
    expect(s.drawPile).toHaveLength(55 - 10 - 12);
    const aside = s.setAside.map((c) => c.id);
    s.phase = "round_end";
    startRound(s, ctx);
    expect(s.round).toBe(2);
    expect(allCards(s)).toHaveLength(55);
    expect(s.setAside).toHaveLength(10);
    // returned to the mix: not the same set (with this seed)
    expect(s.setAside.map((c) => c.id)).not.toEqual(aside);
    expect(s.hands["a"]).toHaveLength(6);
  });

  it("only the configurer sets options and starts; long match = rounds per seat", () => {
    const s = createInitialState(["a", "b", "c", "d"].map((id) => ({ id })), seededRandom(1));
    const ctx = makeCtx({ configurerId: "a" });
    const opts = { type: "set_options", options: { autoDraw: true, longMatch: true } } as const;
    expect(applyInput(s, "b", opts, ctx).ok).toBe(false);
    apply(s, "a", opts, ctx);
    expect(s.totalRounds).toBe(4);
    expect(applyInput(s, "b", { type: "start" }, ctx).ok).toBe(false);
    apply(s, "a", { type: "start" }, ctx);
    expect(s.phase).toBe("playing");
    expect(applyInput(s, "a", opts, ctx).ok).toBe(false);
  });
});

describe("starter of the next round", () => {
  it("lowest points starts; tie goes to the better initial hand", () => {
    const s = createInitialState(["a", "b", "c"].map((id) => ({ id })), seededRandom(1));
    s.phase = "round_end";
    s.round = 1;
    s.points = { a: 3, b: 1, c: 2 };
    for (let seed = 1; seed < 20; seed++) {
      const t = structuredClone(s);
      startRound(t, makeCtx({ random: seededRandom(seed) }));
      expect(t.turnId).toBe("b");
    }
    // tie on points: whoever holds the higher hand starts
    const tied = structuredClone(s);
    tied.points = { a: 2, b: 2, c: 5 };
    const ctx = makeCtx({ random: seededRandom(5) });
    startRound(tied, ctx);
    const keyOf = (id: string) => (tied.hands[id] ?? []).map((c) => (c.kind === "number" ? c.value : 0)).sort((x, y) => y - x);
    const better = keyOf("a") > keyOf("b") ? "a" : "b";
    const cmp = (x: number[], y: number[]) => {
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return (x[i] as number) - (y[i] as number);
      return 0;
    };
    const winner = cmp(keyOf("a"), keyOf("b")) >= 0 ? "a" : "b";
    expect(["a", "b"]).toContain(tied.turnId);
    if (cmp(keyOf("a"), keyOf("b")) !== 0) expect(tied.turnId).toBe(winner);
    expect(better).toBeDefined();
  });
});

describe("turn flow", () => {
  it("a single raises the climb, then refill: draw and end turn pass the turn", () => {
    const s = playingState(["a", "b", "c"], { a: cards("n5-0", "n6-0"), b: cards("n9-0") }, cards("n2-0", "n3-0", "n4-0"));
    const events = apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    expect(events[0]).toMatchObject({ type: "played" });
    expect(s.currentValue).toBe(5);
    expect(s.turnId).toBe("a");
    expect(s.turnStep).toBe("refill");
    apply(s, "a", { type: "draw" });
    expect(s.hands["a"]).toHaveLength(4);
    expect(s.drawPile).toHaveLength(0);
    apply(s, "a", { type: "end_turn" });
    expect(s.turnId).toBe("b");
    expect(s.forgottenId).toBeNull();
  });

  it("rejects out-of-turn, wrong step and illegal plays without changing state", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n6-0") }, cards("n2-0"));
    const before = structuredClone(s);
    expect(applyInput(s, "b", { type: "play", cardIds: ["n6-0"] }, makeCtx()).ok).toBe(false);
    expect(applyInput(s, "a", { type: "draw" }, makeCtx()).ok).toBe(false);
    expect(applyInput(s, "a", { type: "take_pile" }, makeCtx()).ok).toBe(false);
    expect(applyInput(s, "a", { type: "play", cardIds: ["n6-0"] }, makeCtx()).ok).toBe(false);
    expect(s).toEqual(before);
  });

  it("skip keeps the value; reverse flips the direction; both pass the turn", () => {
    const s = playingState(["a", "b", "c"], { a: cards("skip-0", "n4-0"), b: cards("reverse-0", "n9-0"), c: cards("n9-1") }, [], "a");
    s.climb = [{ playerId: "c", cards: cards("n8-0"), wildValue: null, baseValue: 8, resultValue: 8, doubled: false, opened: true, special: null }];
    s.currentValue = 8;
    apply(s, "a", { type: "play", cardIds: ["skip-0"] });
    expect(s.currentValue).toBe(8);
    expect(s.turnId).toBe("b");
    expect(s.direction).toBe("cw");
    apply(s, "b", { type: "play", cardIds: ["reverse-0"] });
    expect(s.currentValue).toBe(8);
    expect(s.direction).toBe("ccw");
    expect(s.turnId).toBe("a");
  });

  it("direction ccw goes backwards and skips removed seats", () => {
    const s = playingState(["a", "b", "c", "d"], {});
    s.direction = "ccw";
    expect(nextSeat(s, "a")).toBe("d");
    s.removedIds = ["d"];
    expect(nextSeat(s, "a")).toBe("c");
    s.direction = "cw";
    s.removedIds = ["b"];
    expect(nextSeat(s, "a")).toBe("c");
  });

  it("taking the pile ends the climb and the same player opens the next one", () => {
    const s = playingState(["a", "b"], { a: cards("n2-0", "n3-0"), b: cards("n5-0") }, cards("n4-0"), "b");
    s.hands["a"] = cards("n3-0");
    s.climb = [
      { playerId: "a", cards: cards("n8-0"), wildValue: null, baseValue: 8, resultValue: 8, doubled: false, opened: true, special: null },
      { playerId: "a", cards: cards("n9-0"), wildValue: null, baseValue: 9, resultValue: 9, doubled: false, opened: false, special: null },
    ];
    s.currentValue = 9;
    const events = apply(s, "b", { type: "take_pile" });
    expect(events).toEqual([{ type: "pile_taken", playerId: "b", count: 2 }]);
    expect(s.scorePiles["b"]?.map((c) => c.id)).toEqual(["n8-0", "n9-0"]);
    expect(s.climb).toEqual([]);
    expect(s.currentValue).toBe(0);
    expect(s.turnId).toBe("b");
    expect(s.turnStep).toBe("act");
    expect(s.stats.pilesTaken["b"]).toBe(1);
    apply(s, "b", { type: "play", cardIds: ["n5-0"] });
    expect(s.currentValue).toBe(5);
  });
});

describe("forgotten card", () => {
  const base = () => playingState(["a", "b"], { a: cards("n5-0", "n6-0"), b: cards("n9-0", "n8-0", "n7-0", "n6-1", "n5-1", "n4-0") }, cards("n2-0", "n3-0", "n4-1", "n2-1", "n3-1", "n10-0", "n11-0", "n12-0", "n10-1", "n11-1", "n12-1"));

  it("ending the turn below the limit with cards left takes it; the owner changes", () => {
    const s = base();
    apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    const events = apply(s, "a", { type: "end_turn" });
    expect(events[0]).toEqual({ type: "forgot", playerId: "a" });
    expect(s.forgottenId).toBe("a");
    // gets the cards anyway: hand back to the limit (6 with two seats)
    expect(events).toContainEqual({ type: "drew", playerId: "a", count: 5 });
    expect(s.hands["a"]).toHaveLength(6);
    // b plays and forgets too: takes it from a
    apply(s, "b", { type: "play", cardIds: ["n5-1"] });
    apply(s, "b", { type: "end_turn" });
    expect(s.forgottenId).toBe("b");
  });

  it("holding it already: no new event; drawing first avoids it", () => {
    const s = base();
    s.forgottenId = "a";
    apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    const events = apply(s, "a", { type: "end_turn" });
    expect(events.some((e) => e.type === "forgot")).toBe(false);
    expect(s.hands["a"]).toHaveLength(6);
    const t = base();
    apply(t, "a", { type: "play", cardIds: ["n5-0"] });
    apply(t, "a", { type: "draw" });
    apply(t, "a", { type: "end_turn" });
    expect(t.forgottenId).toBeNull();
  });

  it("an empty hand cannot end the turn while there are cards to draw", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n6-0") }, cards("n2-0"));
    apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    expect(applyInput(s, "a", { type: "end_turn" }, makeCtx()).ok).toBe(false);
    apply(s, "a", { type: "draw" });
    expect(s.hands["a"]).toHaveLength(1);
    apply(s, "a", { type: "end_turn" });
    // drew everything that was left: nothing forgotten
    expect(s.forgottenId).toBeNull();
    expect(s.turnId).toBe("b");
  });

  it("auto draw refills and passes by itself, with no Forgotten", () => {
    const s = base();
    s.options.autoDraw = true;
    apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    expect(s.hands["a"]).toHaveLength(6);
    expect(s.turnId).toBe("b");
    expect(s.turnStep).toBe("act");
    expect(s.forgottenId).toBeNull();
  });
});

describe("round end", () => {
  it("ends at once when a hand and the draw pile are empty, scoring and discarding", () => {
    const s = playingState(["a", "b", "c"], { a: cards("n5-0"), b: cards("n6-0", "n6-1"), c: cards("n7-0") });
    s.scorePiles["b"] = cards("n2-0", "n3-0");
    s.scorePiles["c"] = cards("n4-0");
    s.forgottenId = "c";
    const events = apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    expect(events.map((e) => e.type)).toEqual(["played", "round_end"]);
    expect(s.phase).toBe("round_end");
    const lines = s.results[0]?.lines ?? [];
    expect(lines.find((l) => l.playerId === "b")).toMatchObject({ position: 1, total: 1, pileValueSum: 5 });
    expect(lines.find((l) => l.playerId === "c")).toMatchObject({ position: 2, forgottenPenalty: -1, total: 1 });
    expect(lines.find((l) => l.playerId === "a")).toMatchObject({ position: 3, total: 3 });
    expect(s.points).toMatchObject({ a: 3, b: 1, c: 1 });
    // the leftover climb and hands do not score
    expect(s.scorePiles["a"]).toHaveLength(0);
  });

  it("the last round goes to final with winners", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n6-0") });
    s.round = 3;
    s.scorePiles["b"] = cards("n2-0");
    apply(s, "a", { type: "play", cardIds: ["n5-0"] });
    expect(s.phase).toBe("final");
    expect(s.winnerIds).toEqual(["a"]);
  });

  it("next_round needs a human and only works in round_end", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n6-0") });
    expect(applyInput(s, "a", { type: "next_round" }, makeCtx()).ok).toBe(false);
    s.phase = "round_end";
    expect(applyInput(s, "a", { type: "next_round" }, makeCtx({ isHuman: () => false })).ok).toBe(false);
    apply(s, "a", { type: "next_round" });
    expect(s.phase).toBe("playing");
    expect(s.round).toBe(2);
  });
});

describe("dropped players", () => {
  it("removal shuffles the hand back into the draw pile and passes the turn", () => {
    const s = playingState(["a", "b", "c"], { a: cards("n5-0", "n6-0"), b: cards("n7-0"), c: cards("n8-0") }, cards("n2-0"), "a");
    s.forgottenId = "a";
    removeSeat(s, "a", makeCtx());
    expect(s.removedIds).toEqual(["a"]);
    expect(s.drawPile).toHaveLength(3);
    expect(s.hands["a"]).toEqual([]);
    expect(s.forgottenId).toBeNull();
    expect(s.turnId).toBe("b");
    expect(s.phase).toBe("playing");
  });

  it("remove_player waits REMOVE_AFTER_MS of continuous absence and only for an absent player", () => {
    const s = playingState(["a", "b", "c"], { a: cards("n5-0"), b: cards("n7-0"), c: cards("n8-0") }, cards("n2-0"), "a");
    const gone = (id: string) => id !== "a";
    s.waitingSince = 1000;
    s.droppedAt = { a: 1000 };
    const early = makeCtx({ now: 20_000, connected: gone });
    expect(applyInput(s, "b", { type: "remove_player", playerId: "a" }, early).ok).toBe(false);
    const late = makeCtx({ now: 31_000, connected: gone });
    expect(applyInput(s, "b", { type: "remove_player", playerId: "c" }, late).ok).toBe(false);
    apply(s, "b", { type: "remove_player", playerId: "a" }, late);
    expect(s.removedIds).toEqual(["a"]);
    expect(s.turnId).toBe("b");
  });

  it("fewer than two seats left ends the match", () => {
    const s = playingState(["a", "b"], { a: cards("n5-0"), b: cards("n7-0") }, [], "a");
    s.points = { a: 1, b: 4 };
    const events = removeSeat(s, "a", makeCtx());
    expect(s.phase).toBe("final");
    expect(s.winnerIds).toEqual(["b"]);
    expect(events.some((e) => e.type === "game_over")).toBe(true);
  });

  it("a removed seat is skipped in later rounds and its cards are still in the deck", () => {
    const s = createInitialState(["a", "b", "c"].map((id) => ({ id })), seededRandom(1));
    startRound(s, makeCtx());
    removeSeat(s, "a", makeCtx());
    s.phase = "round_end";
    startRound(s, makeCtx());
    expect(s.hands["a"]).toEqual([]);
    expect(allCards(s)).toHaveLength(57);
    expect(s.turnId).not.toBe("a");
  });
});

describe("parseInput", () => {
  it("accepts well-formed inputs", () => {
    expect(parseInput({ type: "start" })).toEqual({ type: "start" });
    expect(parseInput({ type: "play", cardIds: ["n5-0"] })).toEqual({ type: "play", cardIds: ["n5-0"] });
    expect(parseInput({ type: "play", cardIds: ["wild-0"], wildValue: 7 })).toEqual({ type: "play", cardIds: ["wild-0"], wildValue: 7 });
    expect(parseInput({ type: "set_options", options: { autoDraw: true, longMatch: false } })).toEqual({ type: "set_options", options: { autoDraw: true, longMatch: false } });
    expect(parseInput({ type: "remove_player", playerId: "x" })).toEqual({ type: "remove_player", playerId: "x" });
  });

  it("rejects junk", () => {
    const junk: unknown[] = [
      null, 5, "play", [], {}, { type: "nope" },
      { type: "play" },
      { type: "play", cardIds: [] },
      { type: "play", cardIds: ["a", "b", "c"] },
      { type: "play", cardIds: ["a", "a"] },
      { type: "play", cardIds: [1] },
      { type: "play", cardIds: [""] },
      { type: "play", cardIds: ["wild-0"], wildValue: 1 },
      { type: "play", cardIds: ["wild-0"], wildValue: 13 },
      { type: "play", cardIds: ["wild-0"], wildValue: "7" },
      { type: "play", cardIds: ["wild-0"], wildValue: 7.5 },
      { type: "set_options" },
      { type: "set_options", options: { autoDraw: 1, longMatch: false } },
      { type: "set_options", options: { autoDraw: true } },
      { type: "remove_player" },
      { type: "remove_player", playerId: 3 },
    ];
    for (const j of junk) expect(parseInput(j)).toBeNull();
  });
});
