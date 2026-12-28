import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { PLANET, PORTAL } from "./board";
import { ACTION_MS, FINAL_MS, REVEAL_MS } from "./constants";
import game from "./server";

const IDS = ["a", "b", "c", "d"];

function room(n = 2) {
  const r = createTestRoom(game, IDS.slice(0, n).map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed: 3 });
  game.onStart(r);
  return r;
}
type TestRoom = ReturnType<typeof room>;
function send(r: TestRoom, id: string, raw: unknown) {
  const player = r.getPlayer(id);
  const input = game.parseInput(raw);
  if (!player || !input) throw new Error("bad input");
  game.onInput(r, player, input);
}
function leave(r: TestRoom, id: string) {
  const player = r.getPlayer(id);
  if (!player) throw new Error("no player");
  r.setPlayers(r.players.filter((p) => p.id !== id));
  game.onPlayerLeave(r, player, "left");
}

describe("servidor", () => {
  it("só o VIP escolhe e começa; toques seguidos não se desfazem", () => {
    const r = room();
    send(r, "b", { type: "start" });
    expect([r.state.phase, r.events.at(-1)]).toMatchObject(["setup", { type: "rejected", playerId: "b" }]);
    send(r, "a", { type: "set_options", options: { quick: true } });
    send(r, "a", { type: "set_options", options: { field: true } });
    expect(r.state.options).toEqual({ quick: true, field: true, fullRanking: false });
    send(r, "a", { type: "start" });
    expect(r.state.phase).toBe("roll");
  });

  it("o relógio lança o dado, que só vale depois de pousar", () => {
    const r = room();
    send(r, "a", { type: "start" });
    expect(game.getHostView(r).remainingMs).toBe(ACTION_MS);
    r.advance(ACTION_MS);
    expect(game.getHostView(r)).toMatchObject({ phase: "reveal", rollSeq: 1, remainingMs: null, moves: [] });
    r.advance(REVEAL_MS);
    expect(r.state.phase).toBe("show");
  });

  it("todos parados: a partida acaba sozinha, com um vencedor", () => {
    const r = room(3);
    send(r, "a", { type: "start" });
    r.advance(30 * 60_000);
    expect(Object.values(r.endedWith ?? {}).sort()).toEqual([0, 0, 3]);
  });

  it("quem cai continua no lugar; quem sai é removido; restou um, ele vence", () => {
    const r = room(2);
    send(r, "a", { type: "start" });
    const a = r.getPlayer("a") ?? makePlayer("a");
    game.onPlayerLeave(r, { ...a, connected: false }, "disconnected");
    expect(r.state.seats[0]?.removed).toBe(false);
    leave(r, "a");
    expect(game.getHostView(r)).toMatchObject({ phase: "final", turnId: null });
    r.advance(FINAL_MS);
    expect(r.endedWith).toEqual({ a: 0, b: 2 });
  });

  it("sem humanos, a partida acaba", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makeBot("b"), makeBot("c")]);
    game.onStart(r);
    send(r, "a", { type: "start" });
    leave(r, "a");
    expect(r.endedWith).not.toBeNull();
  });
});

describe("simulação só com bots", () => {
  it("termina sempre, com o tabuleiro válido", () => {
    for (let seed = 1; seed <= 64; seed++) {
      const n = 2 + (seed % 3);
      const r = createTestRoom(game, IDS.slice(0, n).map((id) => makeBot(id)), { seed });
      r.state.options = { quick: seed % 2 === 0, field: seed % 4 > 1, fullRanking: seed % 8 > 3 };
      let bad = 0;
      simulateWithBots(game, r, {
        maxMs: 6 * 3_600_000,
        onStep: () => {
          for (const s of r.state.seats) if (s.ships.some((p) => p < PLANET || p > PORTAL || !Number.isInteger(p))) bad++;
        },
      });
      expect(bad).toBe(0);
      expect(r.endedWith, `seed ${seed}`).not.toBeNull();
      expect(r.state.seats.some((s) => s.removed)).toBe(false);
      expect(r.state.finishedIds.length).toBeGreaterThanOrEqual(r.state.options.fullRanking ? n - 1 : 1);
    }
  }, 60_000);
});
