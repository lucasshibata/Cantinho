/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known players */
import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { BOT_PICK_MAX_MS, MONSTER_NAMES, PICK_DONE_MS, PICK_MS, PICK_READY_MS } from "./constants";
import { advancePick, applyInput, beginPicking, parseInput, removeSeat } from "./rules";
import game from "./server";
import { makeCtx, newState } from "./test-helpers";
import type { State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

function opened(seats = ["a", "b", "c"], seed = 1): State {
  const s = newState(seats, seed);
  beginPicking(s, { now: 0 });
  advancePick(s, { now: PICK_READY_MS });
  return s;
}
const pick = (s: State, id: string, monster: number) =>
  applyInput(s, id, { type: "pick", monster }, makeCtx({ now: 5_000 }));
const indexes = (s: State) => s.seatIds.map((id) => s.monsters[id]!.monsterIndex);

describe("creature pick", () => {
  it("only accepts existing creatures", () => {
    expect(parseInput({ type: "pick", monster: 5 })).toEqual({ type: "pick", monster: 5 });
    for (const monster of [-1, 6, 1.5, "1", null, undefined, NaN])
      expect(parseInput({ type: "pick", monster })).toBeNull();
  });

  it("nobody picks before it opens, nor plays before the match starts", () => {
    const s = newState(["a", "b"]);
    beginPicking(s, { now: 0 });
    expect(pick(s, "a", 0).ok).toBe(false);
    expect(buildPlayerView(s, { id: "a" }, { now: 0, nextInMs: null }).canPick).toBe(false);
    advancePick(s, { now: PICK_READY_MS });
    expect(applyInput(s, "a", { type: "roll" }, makeCtx()).ok).toBe(false);
    const view = buildPlayerView(s, { id: "a" }, { now: PICK_READY_MS, nextInMs: null });
    expect(view).toMatchObject({ canPick: true, myTurn: false, canRoll: false });
    expect(view.pick).toEqual({
      stage: "open",
      remainingMs: PICK_MS,
      pickedIds: [],
      drawnIds: [],
    });
  });

  it("the first one keeps the creature: it is locked for the others and cannot be changed", () => {
    for (let monster = 0; monster < MONSTER_NAMES.length; monster++) {
      const s = opened(["a", "b", "c", "d", "e", "f"], monster + 1);
      expect(pick(s, "c", monster).ok).toBe(true);
      expect(pick(s, "a", monster)).toEqual({
        ok: false,
        error: `${MONSTER_NAMES[monster]} já foi escolhida! Pegue outra`,
      });
      expect(pick(s, "c", (monster + 1) % 6)).toMatchObject({ ok: false });
      expect(s.monsters["c"]!.monsterIndex).toBe(monster);
      expect(new Set(indexes(s)).size).toBe(6);
    }
  });

  it("closes when everybody picked, shows the result and starts turn 1", () => {
    const s = opened();
    pick(s, "a", 2);
    pick(s, "b", 0);
    expect(s.pick!.stage).toBe("open");
    pick(s, "c", 1);
    expect(s.pick).toMatchObject({ stage: "done", endsAt: 5_000 + PICK_DONE_MS, drawnIds: [] });
    expect(indexes(s)).toEqual([2, 0, 1]);
    expect(advancePick(s, { now: 9_000 })).toMatchObject([{ type: "turn_start", playerId: "a" }]);
    expect(s).toMatchObject({ phase: "rolling", turnNo: 1, pick: null });
  });

  it("who runs out of time gets a free creature", () => {
    const s = opened(["a", "b", "c", "d", "e", "f"], 4);
    pick(s, "a", 3);
    advancePick(s, { now: PICK_READY_MS + PICK_MS });
    expect(s.pick).toMatchObject({ stage: "done", drawnIds: ["b", "c", "d", "e", "f"] });
    expect(s.monsters["a"]!.monsterIndex).toBe(3);
    expect(new Set(indexes(s)).size).toBe(6);
    expect(pick(s, "b", 0).ok).toBe(false);
  });

  it("a player who leaves frees the creature and is not waited for", () => {
    const s = opened();
    pick(s, "a", 4);
    removeSeat(s, "a", { now: 6_000 });
    expect(s).toMatchObject({ phase: "picking", turnNo: 0, turnId: "b" });
    expect(pick(s, "b", 4).ok).toBe(true);
    removeSeat(s, "c", { now: 7_000 });
    // One left: the match is over.
    expect(s).toMatchObject({ phase: "final", pick: null, winnerIds: ["b"] });

    const t = opened();
    pick(t, "a", 0);
    pick(t, "b", 1);
    removeSeat(t, "c", { now: 7_000 });
    expect(t.pick).toMatchObject({ stage: "done", endsAt: 7_000 + PICK_DONE_MS });
    expect(buildHostView(t, { now: 7_000, nextInMs: null }).seats[0]!.isTurn).toBe(false);
  });

  it("the room runs the clocks; bots never repeat a creature nor get refused", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const seats = [makePlayer("a"), ...[1, 2, 3, 4, 5].map((n) => makeBot(`b${n}`))];
      const r = createTestRoom(game, seats, { seed });
      game.onStart(r);
      const a = r.getPlayer("a")!;
      const plans = new Map<string, { key: string; at: number }>();
      let took = false;
      for (let t = 0; t < PICK_READY_MS + PICK_MS && r.state.pick?.stage !== "done"; t += 250) {
        r.advance(250);
        for (const bot of seats.slice(1)) {
          const plan = game.decideBot!(r, bot);
          if (!plan) continue;
          const old = plans.get(bot.id);
          if (old?.key !== plan.key)
            plans.set(bot.id, { key: plan.key, at: r.now() + plan.delayMs });
          else if (r.now() >= old.at) game.onInput(r, bot, plan.input);
        }
        if (!took && r.state.pick?.stage === "open") {
          took = true;
          game.onInput(r, a, { type: "pick", monster: seed % 6 });
        }
      }
      expect(r.state.monsters["a"]!.monsterIndex).toBe(seed % 6);
      expect(new Set(indexes(r.state)).size).toBe(6);
      expect(r.events.filter((e) => (e as { type: string }).type === "rejected")).toEqual([]);
      r.advance(PICK_DONE_MS + BOT_PICK_MAX_MS);
      expect(r.state.turnNo).toBe(1);
    }
  });
});
