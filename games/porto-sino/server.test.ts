import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makeBot, makePlayer, simulateWithBots } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FINAL_MS, SUSPENSE_MS } from "./constants";
import game from "./server";
import { aliveSeats, seatOf } from "./state";
import { countCards } from "./test-helpers";

const IDS = ["a", "b", "c", "d", "e", "f"];

function room(n = 3) {
  const r = createTestRoom(game, IDS.slice(0, n).map((id, i) => makePlayer(id, { isVip: i === 0 })), { seed: 3 });
  game.onStart(r);
  send(r, "a", { type: "start" });
  return r;
}
type TestRoom = ReturnType<typeof room>;
function send(r: TestRoom, id: string, raw: unknown) {
  const player = r.getPlayer(id);
  const input = game.parseInput(raw);
  if (!player || !input) throw new Error("bad input");
  game.onInput(r, player, input);
}
const view = (r: TestRoom, id: string) => game.getPlayerView(r, r.getPlayer(id) ?? makePlayer(id));
const turn = (r: TestRoom) => r.state.turnId ?? "";

describe("servidor", () => {
  it("a TV e os outros nunca recebem cartas ocultas, nem a resposta antes da hora", () => {
    const r = room();
    const actor = turn(r);
    const [other = ""] = IDS.slice(0, 3).filter((id) => id !== actor);
    const secrets = (owner: string) => (seatOf(r.state, owner)?.hand ?? []).map((c) => `"${c.id}"`);
    const check = () => {
      const host = JSON.stringify(game.getHostView(r));
      for (const id of IDS.slice(0, 3)) {
        for (const viewer of IDS.slice(0, 3).filter((v) => v !== id))
          for (const secret of secrets(id)) expect(JSON.stringify(view(r, viewer))).not.toContain(secret);
        for (const secret of [...secrets(id), ...r.state.deck.map((c) => `"${c.id}"`)]) expect(host).not.toContain(secret);
      }
      expect(host).not.toContain("truth");
    };
    check();
    send(r, actor, { type: "act", kind: "tax" });
    send(r, other, { type: "challenge", seq: r.state.window?.seq });
    check();
    expect(game.getHostView(r).reveal?.honest).toBeNull();
    expect(JSON.stringify(view(r, actor))).not.toContain("truth");
    r.advance(SUSPENSE_MS);
    expect(typeof game.getHostView(r).reveal?.honest).toBe("boolean");
    check();
    expect(game.getPlayerView(r, makePlayer("z"))).toMatchObject({ spectator: true, hand: [], react: null, actions: [] });
  });

  it("os botões de reação são iguais para qualquer mão", () => {
    const r = room();
    send(r, turn(r), { type: "act", kind: "aid" });
    const reacts = IDS.slice(0, 3).filter((id) => id !== turn(r)).map((id) => view(r, id).react);
    expect(reacts[0]).toEqual(reacts[1]);
    expect(reacts[0]).toMatchObject({ canChallenge: false, blockWith: ["treasurer"] });
  });

  it("os tempos escolhidos pelo líder valem", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
    game.onStart(r);
    send(r, "b", { type: "set_options", options: { turnMs: 90_000 } });
    expect(r.state.options.turnMs).toBe(45_000);
    send(r, "a", { type: "set_options", options: { turnMs: 30_000, reactMs: 8_000 } });
    send(r, "a", { type: "start" });
    expect(game.getHostView(r).clock?.totalMs).toBe(30_000);
    send(r, turn(r), { type: "act", kind: "aid" });
    expect(game.getHostView(r).clock?.totalMs).toBe(8_000);
    const coins = seatOf(r.state, turn(r))?.coins ?? 0;
    r.advance(8_000);
    expect(seatOf(r.state, turn(r))?.coins).toBe(coins + 2);
  });

  it("quem cai mantém o lugar; depois da tolerância vira ausente; voltou, joga", () => {
    const r = room();
    const id = turn(r);
    const player = makePlayer(id, { connected: false });
    const hand = seatOf(r.state, id)?.hand;
    game.onPlayerLeave(r, player, "disconnected");
    r.advance(ABSENT_GRACE_MS - 1);
    expect([seatOf(r.state, id)?.away, turn(r)]).toEqual([false, id]);
    r.advance(1);
    expect(seatOf(r.state, id)?.away).toBe(true);
    game.onPlayerJoin(r, makePlayer(id));
    expect([seatOf(r.state, id)?.away, view(r, id).hand]).toEqual([false, hand]);
  });

  it("a TV caída congela tudo, até a tela final", () => {
    const r = room(2);
    game.onHostConnection?.(r, false);
    const before = JSON.stringify(r.state);
    r.advance(600_000);
    expect(JSON.stringify(r.state)).toBe(before);
    game.onHostConnection?.(r, true);
    const loser = turn(r);
    r.setPlayers(r.players.filter((p) => p.id !== loser));
    game.onPlayerLeave(r, makePlayer(loser), "left");
    expect([r.state.phase, r.announcedEndMs]).toEqual(["final", FINAL_MS]);
    game.onHostConnection?.(r, false);
    expect(r.announcedEndMs).toBeNull();
    r.advance(FINAL_MS * 2);
    expect(r.endedWith).toBeNull();
    game.onHostConnection?.(r, true);
    r.advance(FINAL_MS);
    expect(r.endedWith).not.toBeNull();
  });

  it("sem gente (ou sem adversário na preparação), a partida acaba", () => {
    const r = createTestRoom(game, [makePlayer("a", { isVip: true }), makeBot("x"), makeBot("y")]);
    game.onStart(r);
    send(r, "a", { type: "start" });
    r.setPlayers(r.players.filter((p) => p.id !== "a"));
    game.onPlayerLeave(r, makePlayer("a"), "left");
    expect(r.endedWith).not.toBeNull();
    const s = createTestRoom(game, [makePlayer("a", { isVip: true }), makePlayer("b")]);
    game.onStart(s);
    s.setPlayers(s.players.filter((p) => p.id !== "b"));
    game.onPlayerLeave(s, makePlayer("b"), "left");
    expect(s.endedWith).not.toBeNull();
  });
});

describe("simulação só com bots", () => {
  it("termina sempre, com 15 cartas, um vencedor e pontos por colocação", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const n = 2 + (seed % 5);
      const r = createTestRoom(game, IDS.slice(0, n).map((id) => makeBot(id)), { seed });
      let bad = 0;
      simulateWithBots(game, r, {
        maxMs: 3 * 3_600_000,
        onStep: () => {
          const { state } = r;
          if (countCards(state) !== 15 || state.seats.some((s) => s.coins < 0 || s.coins > 12)) bad++;
          if (state.phase !== "final" && aliveSeats(state).length === 0) bad++;
        },
      });
      for (const e of r.events) seen.add((e as { type: string }).type);
      expect(bad, `seed ${seed}`).toBe(0);
      expect(r.events.filter((e) => (e as { type: string }).type === "rejected"), `seed ${seed}`).toEqual([]);
      expect(Object.values(r.endedWith ?? {}).sort(), `seed ${seed}`).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    }
    // Every kind of play shows up.
    for (const type of ["challenge", "revealed", "block", "blocked", "stole", "exchanged", "refunded", "eliminated"]) expect(seen).toContain(type);
  }, 60_000);
});
