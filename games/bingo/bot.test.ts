import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBot } from "./bot";
import { BOT_CLAIM_MAX_MS, BOT_CLAIM_MIN_MS, MIN_DRAW_GAP_MS } from "./constants";
import { allBalls } from "./numbers";
import { createInitialState, type State } from "./rules";
import game from "./server";
import type { ControlInput } from "./types";

function playingState(): State {
  const s = createInitialState(["bot"], () => 0.3);
  s.phase = "playing";
  s.globe.drawn = [{ n: 1, atMs: 0 }];
  return s;
}

describe("bingo: bot", () => {
  it("não age sem cartela completa", () => {
    expect(decideBot(playingState(), "bot", 0, () => 0.5)).toBeNull();
  });

  it("grita BINGO com a cartela completa, com atraso dentro dos limites", () => {
    const s = playingState();
    s.globe.drawn = allBalls().map((n) => ({ n, atMs: n }));
    s.globe.remaining = [];
    for (const roll of [0, 0.5, 0.999]) {
      const s2 = structuredClone(s);
      const plan = decideBot(s2, "bot", 0, () => roll);
      expect(plan?.input).toEqual({ type: "claim" });
      expect(plan?.delayMs).toBeGreaterThanOrEqual(BOT_CLAIM_MIN_MS);
      expect(plan?.delayMs).toBeLessThanOrEqual(BOT_CLAIM_MAX_MS);
      expect(plan?.key).toBe(`0:${s2.globe.drawn.length}`);
    }
  });

  it("sorteia o atraso uma vez por situação e para depois de ganhar", () => {
    const s = playingState();
    s.globe.drawn = allBalls().map((n) => ({ n, atMs: n }));
    const first = decideBot(s, "bot", 0, () => 0.1);
    const again = decideBot(s, "bot", 0, () => 0.9);
    expect(again?.delayMs).toBe(first?.delayMs);
    s.winners.push({ cardId: s.cards.bot?.[0] ?? "", playerId: "bot", ballCount: 75, stage: 0 });
    expect(decideBot(s, "bot", 0, () => 0.1)).toBeNull();
  });

  it("não age no setup nem em cooldown", () => {
    const s = playingState();
    s.globe.drawn = allBalls().map((n) => ({ n, atMs: n }));
    s.cooldownUntil.bot = 5_000;
    expect(decideBot(s, "bot", 0, () => 0.5)).toBeNull();
    s.cooldownUntil.bot = 0;
    s.phase = "setup";
    expect(decideBot(s, "bot", 0, () => 0.5)).toBeNull();
  });

  it("partida simulada: a TV sorteia e o bot grita o bingo", () => {
    const human = makePlayer("h", { isVip: true });
    const room = createTestRoom(game, [human, makeBot("b1")], { seed: 4 });
    const host = (input: ControlInput) => game.onHostInput?.(room, input);
    host({ type: "configure", stages: [{ mode: "line", prize: "" }] });
    host({ type: "begin" });
    let lastDraw = -MIN_DRAW_GAP_MS;
    simulateWithBots(game, room, {
      maxMs: 600_000,
      onStep() {
        const s = room.state;
        if (s.phase !== "playing") return;
        if (s.checks.some((c) => c.result === "win")) {
          host({ type: "finish" });
        } else if (room.now() - lastDraw >= MIN_DRAW_GAP_MS) {
          lastDraw = room.now();
          host({ type: "draw" });
        }
      },
    });
    expect(room.state.winners.some((w) => w.playerId === "b1")).toBe(true);
    expect(room.endedWith?.b1).toBeGreaterThan(0);
  });
});
