import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FINAL_MS, LAST_WINDOW_MS, RACE_MS, ROUND_RESULT_MS, TURN_MS } from "./constants";
import { roomScores } from "./scoring";
import game from "./server";
import { allCards, cards } from "./test-helpers";
import type { MatchOptions } from "./types";

const IDS = ["a", "b", "c", "d", "e", "f", "g", "h"];

function room(n = 3, options?: Partial<MatchOptions>) {
  const r = createTestRoom(game, IDS.slice(0, n).map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed: 7 });
  game.onStart(r);
  if (options) {
    send(r, "a", { type: "set_options", options });
  }
  send(r, "a", { type: "start" });
  return r;
}
function send(r: ReturnType<typeof createTestRoom<never, never, never, never>> | ReturnType<typeof room>, id: string, raw: unknown) {
  const player = r.getPlayer(id);
  const input = game.parseInput(raw);
  if (!player || !input) throw new Error("bad input");
  game.onInput(r as ReturnType<typeof room>, player, input);
}
const view = (r: ReturnType<typeof room>, id: string) =>
  game.getPlayerView(r, r.getPlayer(id) ?? makePlayer(id));

describe("servidor", () => {
  it("opções trocadas em toques seguidos não se desfazem", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
    game.onStart(r);
    send(r, "a", { type: "set_options", options: { stack: true } });
    send(r, "a", { type: "set_options", options: { mode: "points" } });
    expect(r.state.options).toMatchObject({ stack: true, mode: "points", target: 500, drawUntil: false });
  });

  it("só o VIP configura e começa", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
    game.onStart(r);
    send(r, "b", { type: "start" });
    expect(r.state.phase).toBe("setup");
    expect(r.events.at(-1)).toMatchObject({ type: "rejected", playerId: "b" });
  });

  it("nenhuma view mostra cartas escondidas", () => {
    const r = room(3);
    const host = JSON.stringify(game.getHostView(r));
    const b = JSON.stringify(view(r, "b"));
    for (const c of r.state.hands.a ?? []) {
      expect(host).not.toContain(`"${c.id}"`);
      expect(b).not.toContain(`"${c.id}"`);
    }
    for (const c of r.state.drawPile) expect(b).not.toContain(`"${c.id}"`);
    expect(view(r, "b").hand).toHaveLength(7);
    expect(game.getPlayerView(r, makePlayer("z"))).toMatchObject({ spectator: true, hand: [], canDenounce: false });
  });

  it("o relógio passa a vez, e perder 3 seguidos remove; os que sobram seguem", () => {
    const r = room(2);
    r.advance(TURN_MS);
    expect(Object.values(r.state.missed)).toEqual([1]);
    r.advance(TURN_MS * 4);
    // First player to lose 3 is out: the other one wins.
    expect(r.state.phase).toBe("final");
    expect(r.state.winnerIds).toHaveLength(1);
    r.advance(FINAL_MS);
    expect(Object.values(r.endedWith ?? {}).sort()).toEqual([0, 1]);
  });

  it("quem cai mantém a mão; quem sai é removido e a vez anda", () => {
    const r = room(3);
    const turn = r.state.turnId;
    const player = r.getPlayer(turn) ?? makePlayer(turn);
    const hand = r.state.hands[turn];
    game.onPlayerLeave(r, { ...player, connected: false }, "disconnected");
    game.onPlayerJoin(r, player);
    expect(view(r, turn).hand).toHaveLength(hand?.length ?? 0);
    r.setPlayers(r.players.filter((p) => p.id !== turn));
    game.onPlayerLeave(r, player, "left");
    expect(r.state.turnId).not.toBe(turn);
    expect(allCards(r.state)).toHaveLength(108);
  });

  it("sem humanos na mesa, a partida acaba", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makeBot("x"), makeBot("y")]);
    game.onStart(r);
    send(r, "a", { type: "start" });
    const a = r.getPlayer("a") ?? makePlayer("a");
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, a, "left");
    expect(r.endedWith).not.toBeNull();
  });

  it("a janela do Last! some da view quando fecha", () => {
    const r = room(2);
    const s = r.state;
    s.turnId = "a";
    s.discard = cards("coral-5-0");
    s.activeColor = "coral";
    s.hands.a = cards("coral-1-0", "teal-2-0");
    send(r, "a", { type: "play", cardId: "coral-1-0" });
    expect(view(r, "a").canCall).toBe(true);
    r.advance(LAST_WINDOW_MS + 1);
    expect([view(r, "a").canCall, s.windows]).toEqual([false, {}]);
  });

  it("por pontos: a próxima rodada começa sozinha", () => {
    const r = room(2, { mode: "points", target: 500 });
    const s = r.state;
    s.turnId = "a";
    s.discard = cards("coral-5-0");
    s.activeColor = "coral";
    s.hands.a = cards("coral-1-0");
    send(r, "a", { type: "play", cardId: "coral-1-0" });
    expect(game.getHostView(r)).toMatchObject({ phase: "round_end", nextRoundInMs: ROUND_RESULT_MS });
    r.advance(ROUND_RESULT_MS);
    expect([s.phase, s.round]).toEqual(["playing", 2]);
  });

  it("colocação na sala: vencedor, depois a mão mais leve; empate divide; removido fica com 0", () => {
    const r = room(5);
    const s = r.state;
    s.winnerIds = ["c"];
    s.points = { a: 0, b: 0, c: 80, d: 0, e: 0 };
    s.hands = { a: cards("teal-9-0"), b: cards("teal-2-0"), c: [], d: cards("coral-9-0"), e: [] };
    s.removedIds = ["e"];
    expect(roomScores(s, ["a", "b", "c", "d", "e"])).toEqual({ c: 4, b: 3, a: 2, d: 2, e: 0 });
  });
});

describe("corrida do 9 no servidor", () => {
  it("o relógio do turno espera, e quem não toca em 5 s compra 2", () => {
    const r = room(3, { nines: true });
    const s = r.state;
    s.turnId = "a";
    s.discard = cards("coral-5-0");
    s.activeColor = "coral";
    s.hands = { a: cards("coral-9-0", "teal-1-0", "teal-2-0"), b: cards("teal-3-0"), c: cards("teal-4-0") };
    send(r, "a", { type: "play", cardId: "coral-9-0" });
    expect(view(r, "b")).toMatchObject({ canTap: true, turnId: null, race: { remainingMs: RACE_MS } });
    send(r, "b", { type: "tap" });
    expect(view(r, "b").canTap).toBe(false);
    r.advance(RACE_MS);
    expect([s.race, s.turnId, s.hands.a?.length, s.hands.b?.length, s.hands.c?.length]).toEqual([null, "b", 4, 1, 3]);
    expect(game.getHostView(r).turnRemainingMs).toBe(TURN_MS);
  });
});

describe("simulação só com bots", () => {
  const combos: Partial<MatchOptions>[] = [
    {},
    { stack: true },
    { drawUntil: true },
    { stack: true, drawUntil: true, mode: "points", target: 200 },
    { nines: true, cut: true, block: true, swapZero: true, mass: "number" },
    { nines: true, cut: true, block: true, swapZero: true, mass: "color", stack: true, mode: "points", target: 300 },
  ];
  it("termina sempre, sem perder nem duplicar cartas", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const n = 2 + (seed % 7);
      const r = createTestRoom(game, IDS.slice(0, n).map((id) => makeBot(id)), { seed });
      r.state.options = { ...r.state.options, ...combos[seed % combos.length] };
      let bad = 0;
      simulateWithBots(game, r, {
        maxMs: 6 * 3_600_000,
        onStep: () => {
          const ids = allCards(r.state).map((c) => c.id);
          if (r.state.phase === "playing" && (ids.length !== 108 || new Set(ids).size !== 108)) bad++;
        },
      });
      expect(bad, `seed ${seed}`).toBe(0);
      expect(r.endedWith, `seed ${seed}`).not.toBeNull();
      expect(r.state.removedIds).toEqual([]);
      expect(r.state.winnerIds.length).toBeGreaterThan(0);
    }
  }, 60_000);
});
