/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known monsters */
import { describe, expect, it } from "vitest";
import { SWEEP_COST } from "./constants";
import { applyInput, startFirstTurn } from "./rules";
import { giveCard, makeCtx, newState, putInMarket, setDice } from "./test-helpers";
import { buildHostView, buildPlayerView } from "./views";
import type { State } from "./types";

const opts = { now: 0, nextInMs: null };

function started(n = 3): State {
  const s = newState(["a", "b", "c", "d", "e", "f"].slice(0, n));
  startFirstTurn(s, { now: 0 });
  return s;
}

describe("views", () => {
  it("host view never leaks the deck and describes the market", () => {
    const s = started();
    const view = buildHostView(s, opts);
    expect(view.deckCount).toBe(s.deck.length);
    expect(JSON.stringify(view)).not.toContain(s.deck[0]!);
    expect(view).not.toHaveProperty("deck");
    expect(view.market).toHaveLength(3);
    expect(view.market[0]).toMatchObject({ slot: 0, cardId: expect.not.stringContaining("#") });
    expect(view.seats.map((x) => x.playerId)).toEqual(["a", "b", "c"]);
    expect(view.seats[0]).toMatchObject({
      isTurn: true,
      spot: null,
      monsterName: expect.any(String),
    });
    expect(view.preview).toBeNull();
    expect(view.nextInMs).toBeNull();
  });

  it("turn flags follow the phase", () => {
    const s = started();
    const a = buildPlayerView(s, { id: "a" }, opts);
    const b = buildPlayerView(s, { id: "b" }, opts);
    expect(a).toMatchObject({
      myTurn: true,
      canRoll: true,
      canMark: false,
      canResolve: false,
      buy: [],
    });
    expect(b).toMatchObject({ myTurn: false, canRoll: false, canResolve: false, mustYield: false });
    setDice(s, ["1", "2", "3", "smash", "heart", "energy"]);
    const mid = buildPlayerView(s, { id: "a" }, opts);
    // Nothing marked to swap yet: no roll.
    expect(mid).toMatchObject({ canRoll: false, canMark: true, canResolve: true });
    expect(mid.preview).toMatchObject({ fame: 0, damage: 1, energy: 1 });
    s.dice[1]!.reroll = true;
    expect(buildPlayerView(s, { id: "a" }, opts).canRoll).toBe(true);
    s.rollsUsed = s.rollsMax;
    const last = buildPlayerView(s, { id: "a" }, opts);
    expect(last).toMatchObject({ canRoll: false, canMark: false });
  });

  it("buying exposes costs with discount, affordability, sweep and end turn", () => {
    const s = started();
    s.phase = "buying";
    putInMarket(s, 0, "canto-do-bardo");
    putInMarket(s, 1, "profecia-do-oraculo");
    giveCard(s, "a", "bolsa-de-hermes");
    s.monsters["a"]!.energy = 4;
    const v = buildPlayerView(s, { id: "a" }, opts);
    expect(v.buy[0]).toEqual({ slot: 0, cost: 2, affordable: true });
    expect(v.buy[1]).toEqual({ slot: 1, cost: 4, affordable: true });
    expect(v.canSweep).toBe(true);
    expect(v.sweepCost).toBe(SWEEP_COST);
    expect(v.canEndTurn).toBe(true);
    s.monsters["a"]!.energy = 1;
    const poor = buildPlayerView(s, { id: "a" }, opts);
    expect(poor.buy.every((o) => !o.affordable)).toBe(true);
    expect(poor.canSweep).toBe(false);
    expect(buildPlayerView(s, { id: "b" }, opts)).toMatchObject({
      buy: [],
      canEndTurn: false,
      canSweep: false,
    });
  });

  it("yield answers stay secret; mustYield only for the asked", () => {
    const s = started(5);
    s.spots.olimpo = "b";
    s.spots.santuario = "c";
    setDice(s, ["smash", "1", "1", "2", "3", "heart"]);
    applyInput(s, "a", { type: "resolve" }, makeCtx({ now: 1000 }));
    applyInput(s, "b", { type: "yield", leave: true }, makeCtx());
    const v = buildPlayerView(s, { id: "c" }, { now: 5000, nextInMs: null });
    expect(v.mustYield).toBe(true);
    expect(v.pendingYield).toEqual({
      attackerId: "a",
      askedIds: ["b", "c"],
      answeredIds: ["b"],
      remainingMs: 8000,
    });
    expect(JSON.stringify(v)).not.toContain('"answers"');
    expect(buildPlayerView(s, { id: "b" }, opts).mustYield).toBe(false);
    expect(buildPlayerView(s, { id: "d" }, opts).mustYield).toBe(false);
  });

  it("spectators watch only; out monsters have no actions", () => {
    const s = started();
    const spec = buildPlayerView(s, { id: "zed" }, opts);
    expect(spec).toMatchObject({
      spectator: true,
      me: null,
      myTurn: false,
      canRoll: false,
      buy: [],
    });
    s.monsters["b"]!.alive = false;
    const dead = buildPlayerView(s, { id: "b" }, opts);
    expect(dead.spectator).toBe(false);
    expect(dead.me?.alive).toBe(false);
    expect(dead.canRoll).toBe(false);
  });

  it("final shows nextInMs and no turn", () => {
    const s = started();
    s.phase = "final";
    s.winnerIds = ["a"];
    const v = buildHostView(s, { now: 0, nextInMs: 1234 });
    expect(v.nextInMs).toBe(1234);
    expect(v.seats.some((x) => x.isTurn)).toBe(false);
    expect(buildPlayerView(s, { id: "a" }, opts)).toMatchObject({ myTurn: false, canRoll: false });
  });
});
