import { describe, expect, it } from "vitest";
import { AWAY_TURN_MS } from "./constants";
import { leave, parseInput, setAway, setPause } from "./rules";
import { createInitialState } from "./state";
import { countCards, table } from "./test-helpers";
import { buildPlayerView } from "./views";
import type { ActionKind } from "./types";

const three = () =>
  table({
    a: { hand: ["treasurer", "shadow"], coins: 5 },
    b: { hand: ["guardian", "spy"] },
    c: { hand: ["smuggler", "treasurer"] },
  });
const kinds = (t: ReturnType<typeof table>, id: string): ActionKind[] =>
  buildPlayerView(t.state, id, { now: 0, leaderId: "a" }).actions.map((o) => o.kind);

describe("preparação", () => {
  it("2 cartas e 2 moedas para cada, 15 cartas no total", () => {
    const state = createInitialState(["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: id })));
    const t = { now: 0, random: () => 0.3, leaderId: "a", events: [] };
    return import("./rules").then(({ applyInput }) => {
      expect(applyInput(state, t, "b", { type: "start" })).toBe("Só o líder pode fazer isso");
      expect(applyInput(state, t, "a", { type: "start" })).toBeNull();
      expect(state.seats.every((s) => s.hand.length === 2 && s.coins === 2)).toBe(true);
      expect([state.deck.length, countCards(state)]).toEqual([3, 15]);
    });
  });

  it("com 2 jogadores, quem começa recebe 1 moeda", async () => {
    const { applyInput } = await import("./rules");
    for (const random of [() => 0, () => 0.99]) {
      const state = createInitialState([{ id: "a", name: "a" }, { id: "b", name: "b" }]);
      applyInput(state, { now: 0, random, leaderId: "a", events: [] }, "a", { type: "start" });
      for (const s of state.seats) expect(s.coins).toBe(s.playerId === state.turnId ? 1 : 2);
    }
  });
});

describe("ações gerais", () => {
  it("Bico: 1 moeda, sem reação", () => {
    const t = three();
    t.act("a", "odd_job");
    expect([t.coins().a, t.state.phase]).toEqual([6, "show"]);
    t.tick();
    expect(t.state.turnId).toBe("b");
  });

  it("Ajuda do Porto: não se contesta; passa se ninguém bloquear", () => {
    const t = three();
    t.act("a", "aid");
    expect(t.state.window?.stage).toBe("block");
    expect(t.refused("b", { type: "challenge", seq: t.seq() })).toMatch("bloquear");
    t.pass("b", "c");
    expect(t.coins().a).toBe(7);
  });

  it("Ajuda do Porto: qualquer adversário bloqueia com o Tesoureiro", () => {
    const t = three();
    t.act("a", "aid");
    t.refused("b", { type: "block", seq: t.seq(), character: "guardian" });
    t.block("c", "treasurer");
    t.pass("a", "b");
    expect([t.coins().a, t.types().at(-1)]).toEqual([5, "blocked"]);
  });

  it("Golpe: paga 7, sem reação, e o alvo escolhe a carta", () => {
    const t = table({ a: { hand: ["spy", "spy"], coins: 8 }, b: { hand: ["guardian", "shadow"] } });
    t.act("a", "coup", "b");
    expect([t.coins().a, t.state.window]).toEqual([1, null]);
    t.tick();
    expect(t.state.phase).toBe("lose");
    t.refused("a", { type: "lose", cardId: "guardian-1" });
    t.lose("b", "shadow");
    expect([t.hand("b"), t.seat("b").revealed]).toEqual([["guardian"], ["shadow"]]);
  });

  it("com 10 moedas só resta o Golpe", () => {
    const t = table({ a: { hand: ["spy", "spy"], coins: 10 }, b: { hand: ["guardian", "shadow"] } });
    expect(kinds(t, "a")).toEqual(["coup"]);
    expect(t.refused("a", { type: "act", kind: "odd_job" })).toMatch("obrigatório");
  });

  it("só oferece o que dá para fazer, e a mesma lista para qualquer mão", () => {
    const poor = table({ a: { hand: ["guardian", "guardian"], coins: 2 }, b: { hand: ["spy", "spy"], coins: 0 } });
    expect(kinds(poor, "a")).toEqual(["odd_job", "aid", "tax", "swap"]);
    const other = table({ a: { hand: ["treasurer", "shadow"], coins: 2 }, b: { hand: ["spy", "spy"], coins: 0 } });
    expect(kinds(other, "a")).toEqual(kinds(poor, "a"));
    expect(kinds(poor, "b")).toEqual([]);
    poor.refused("a", { type: "act", kind: "steal", targetId: "b" });
    poor.refused("a", { type: "act", kind: "strike", targetId: "b" });
    poor.refused("b", { type: "act", kind: "odd_job" });
  });
});

describe("contestação da ação", () => {
  it("verdade: quem contestou perde, a carta volta ao baralho e a ação vale", () => {
    const t = three();
    t.act("a", "tax");
    t.challenge("b");
    expect(t.state.reveal?.honest).toBeNull();
    t.tick();
    expect(t.state.reveal?.honest).toBe(true);
    // random() = 0 puts the returned card away from the top.
    expect([t.hand("a").length, countCards(t.state)]).toEqual([2, 15]);
    t.tick();
    expect(t.state.loss).toEqual({ playerId: "b", reason: "wrong_challenge" });
    t.lose("b", "spy");
    expect(t.coins().a).toBe(5);
    t.tick();
    expect(t.coins().a).toBe(8);
  });

  it("blefe: quem blefou perde e a ação é anulada", () => {
    const t = three();
    t.act("a", "swap");
    t.challenge("c");
    t.settle();
    t.lose("a", "shadow");
    t.tick();
    expect([t.state.phase, t.state.turnId, t.hand("a")]).toEqual(["turn", "b", ["treasurer"]]);
  });

  it("Sombra desmascarada: as 3 moedas voltam e o alvo não perde nada", () => {
    const t = table({ a: { hand: ["spy", "spy"], coins: 3 }, b: { hand: ["guardian", "shadow"] } });
    t.act("a", "strike", "b");
    expect(t.coins().a).toBe(0);
    t.challenge("b");
    t.settle();
    expect(t.coins().a).toBe(3);
    t.lose("a", "spy");
    t.tick();
    expect([t.state.turnId, t.hand("b").length]).toEqual(["b", 2]);
  });

  it("vale a primeira reação: a segunda chega com a janela fechada", () => {
    const t = three();
    t.act("a", "tax");
    const seq = t.seq();
    t.challenge("b");
    expect(t.refused("c", { type: "challenge", seq })).toBe("A mesa já seguiu");
    expect(t.state.reveal?.challengerId).toBe("b");
  });

  it("um toque atrasado não cai na janela seguinte", () => {
    const t = three();
    t.act("a", "strike", "b");
    const seq = t.seq();
    t.pass("b", "c");
    expect(t.state.window?.stage).toBe("block");
    expect(t.refused("b", { type: "pass", seq })).toBe("");
    expect(t.state.window?.stage).toBe("block");
  });
});

describe("bloqueio", () => {
  it("só o alvo bloqueia roubo e Sombra", () => {
    const t = three();
    t.act("a", "steal", "b");
    t.pass("b", "c");
    t.refused("c", { type: "block", seq: t.seq(), character: "smuggler" });
    t.block("b", "spy");
    t.pass("a", "c");
    expect(t.coins()).toEqual({ a: 5, b: 2, c: 2 });
  });

  it("roubo leva até 2 moedas", () => {
    const t = table({ a: { hand: ["smuggler", "spy"] }, b: { hand: ["guardian", "spy"], coins: 1 } });
    t.act("a", "steal", "b");
    t.pass("b");
    t.pass("b");
    expect(t.coins()).toEqual({ a: 3, b: 0 });
  });

  it("Sombra bloqueada: as 3 moedas são perdidas", () => {
    const t = three();
    t.act("a", "strike", "b");
    t.pass("b", "c");
    t.block("b", "guardian");
    t.pass("a", "c");
    expect([t.coins().a, t.hand("b").length]).toEqual([2, 2]);
  });

  it("bloqueio verdadeiro contestado: quem contestou perde e o bloqueio vale", () => {
    const t = three();
    t.act("a", "strike", "b");
    t.pass("b", "c");
    t.block("b", "guardian");
    t.challenge("c");
    t.settle();
    t.lose("c", "smuggler");
    t.tick();
    expect([t.coins().a, t.hand("b").length, t.state.turnId]).toEqual([2, 2, "b"]);
  });

  it("dupla perda: blefar a Guardiã e ser contestado custa as 2 influências", () => {
    const t = table({
      a: { hand: ["shadow", "spy"], coins: 3 },
      b: { hand: ["smuggler", "spy"], coins: 4 },
      c: { hand: ["smuggler", "treasurer"] },
    });
    t.act("a", "strike", "b");
    t.pass("b", "c");
    t.block("b", "guardian");
    t.challenge("a");
    t.settle();
    t.lose("b", "spy");
    t.tick();
    expect(t.hand("b")).toEqual([]);
    expect(t.seat("b")).toMatchObject({ coins: 0, place: 3, revealed: ["spy", "smuggler"] });
    t.tick();
    expect(t.state.turnId).toBe("c");
  });

  it("dupla perda: contestar a Sombra verdadeira e depois levar o ataque", () => {
    const t = three();
    t.act("a", "strike", "b");
    t.challenge("b");
    t.settle();
    t.lose("b", "guardian");
    t.tick();
    expect(t.state.window?.stage).toBe("block");
    t.pass("b");
    expect(t.hand("b")).toEqual([]);
  });

  it("alvo eliminado no meio da ação: nada mais acontece com ele", () => {
    const t = table({
      a: { hand: ["smuggler", "spy"] },
      b: { hand: ["guardian"], revealed: ["spy"], coins: 6 },
      c: { hand: ["smuggler", "treasurer"] },
    });
    t.act("a", "steal", "b");
    t.challenge("b");
    t.settle();
    expect(t.seat("b").place).toBe(3);
    // No block window: nobody is left to answer it.
    t.tick();
    expect([t.state.phase, t.types().at(-1), t.coins().a]).toEqual(["show", "fizzled", 2]);
    t.tick();
    expect(t.state.turnId).toBe("c");
  });
});

describe("Espiã", () => {
  it("vê as suas e mais 2, fica com a mesma quantidade e devolve 2", () => {
    const t = table({ a: { hand: ["spy"], revealed: ["spy"] }, b: { hand: ["guardian", "shadow"] } });
    t.act("a", "swap");
    t.pass("b");
    const cards = buildPlayerView(t.state, "a", { now: 0, leaderId: "a" }).exchange?.cards ?? [];
    expect(cards).toHaveLength(3);
    expect(buildPlayerView(t.state, "b", { now: 0, leaderId: "a" }).exchange).toBeNull();
    const ids = cards.map((c) => c.id);
    t.refused("a", { type: "exchange", keepIds: ids.slice(0, 2) });
    t.refused("a", { type: "exchange", keepIds: ["shadow-1"] });
    t.ok("a", { type: "exchange", keepIds: [ids[2] ?? ""] });
    expect([t.seat("a").hand[0]?.id, countCards(t.state), t.state.drawn]).toEqual([ids[2], 15, []]);
  });
});

describe("fim, tempo e ausências", () => {
  it("2 jogadores: a última influência encerra a partida, e a revanche recomeça", () => {
    const t = table({
      a: { hand: ["spy"], revealed: ["spy"], coins: 7 },
      b: { hand: ["guardian"], revealed: ["guardian"] },
    });
    t.act("a", "coup", "b");
    t.tick(2);
    expect([t.state.phase, t.state.winnerId]).toEqual(["final", "a"]);
    expect(t.state.seats.map((s) => [s.place, s.wins, s.points])).toEqual([[1, 1, 2], [2, 0, 1]]);
    t.refused("b", { type: "rematch" });
    t.ok("a", { type: "rematch" });
    expect([t.state.match, t.state.phase, countCards(t.state)]).toEqual([2, "turn", 15]);
    expect(t.state.seats.every((s) => s.hand.length === 2 && s.revealed.length === 0)).toBe(true);
  });

  it("tempo do turno: Bico, ou Golpe se obrigatório; tempo da janela: passa", () => {
    const t = table({ a: { hand: ["spy", "spy"], coins: 9 }, b: { hand: ["guardian", "shadow"] } });
    t.tick();
    expect(t.coins().a).toBe(10);
    t.state.turnId = "a";
    t.state.phase = "turn";
    t.tick();
    expect([t.coins().a, t.state.action?.kind, t.state.action?.targetId]).toEqual([3, "coup", "b"]);
    const u = three();
    u.act("a", "tax");
    u.tick();
    expect(u.coins().a).toBe(8);
  });

  it("tempo de escolher carta: perde uma; na Espiã, fica com as próprias", () => {
    const t = table({ a: { hand: ["spy", "spy"], coins: 7 }, b: { hand: ["guardian", "shadow"] } });
    t.act("a", "coup", "b");
    t.tick(2);
    expect(t.hand("b")).toHaveLength(1);
    const u = table({ a: { hand: ["spy", "shadow"] }, b: { hand: ["guardian", "shadow"] } });
    u.act("a", "swap");
    u.tick(2);
    expect([u.hand("a"), countCards(u.state)]).toEqual([["spy", "shadow"], 15]);
  });

  it("ausente passa na hora e não segura o turno", () => {
    const t = three();
    setAway(t.state, t.ctx(), "b", true);
    t.act("a", "tax");
    t.pass("c");
    expect(t.coins().a).toBe(8);
    t.tick();
    expect([t.state.turnId, t.state.clock?.totalMs]).toEqual(["b", AWAY_TURN_MS]);
  });

  it("pausa congela o relógio e recusa jogadas; a TV e o líder contam separado", () => {
    const t = three();
    t.now = 10_000;
    t.ok("a", { type: "pause" });
    setPause(t.state, t.ctx(), "tv", true);
    const left = t.state.clock?.left;
    expect(left).toBe(35_000);
    expect(t.refused("a", { type: "act", kind: "odd_job" })).toMatch("pausada");
    t.refused("b", { type: "resume" });
    t.now = 99_000;
    t.ok("a", { type: "resume" });
    expect(t.state.clock?.endsAt).toBeNull();
    setPause(t.state, t.ctx(), "tv", false);
    expect(t.state.clock?.endsAt).toBe(99_000 + 35_000);
  });

  it("sair no meio: o alvo devolve o custo, o autor anula, quem bloqueava libera", () => {
    const target = three();
    target.act("a", "strike", "b");
    leave(target.state, target.ctx(), "b");
    expect([target.coins().a, target.seat("b").revealed.length, countCards(target.state)]).toEqual([5, 2, 15]);
    const actor = three();
    actor.act("a", "tax");
    leave(actor.state, actor.ctx(), "a");
    actor.tick();
    expect(actor.state.turnId).toBe("b");
    const blocker = three();
    blocker.act("a", "aid");
    blocker.block("c", "treasurer");
    leave(blocker.state, blocker.ctx(), "c");
    expect(blocker.coins().a).toBe(7);
  });

  it("sair na escolha da Espiã devolve as cartas; sobrando um, ele vence", () => {
    const t = three();
    t.act("a", "swap");
    t.pass("b", "c");
    leave(t.state, t.ctx(), "a");
    expect([countCards(t.state), t.state.turnId]).toEqual([15, "b"]);
    leave(t.state, t.ctx(), "b");
    expect([t.state.phase, t.state.winnerId]).toEqual(["final", "c"]);
  });
});

describe("parseInput", () => {
  it("recusa o que não é do contrato", () => {
    for (const bad of [
      null, 1, [], {}, { type: "x" }, { type: "act", kind: "hack" }, { type: "act", kind: "coup", targetId: 3 },
      { type: "challenge" }, { type: "pass", seq: 1.5 }, { type: "block", seq: 1, character: "king" }, { type: "lose" },
      { type: "exchange", keepIds: ["a", "b", "c"] }, { type: "exchange", keepIds: [1] },
      { type: "set_options", options: { turnMs: 1 } }, { type: "set_options" },
    ])
      expect(parseInput(bad), JSON.stringify(bad)).toBeNull();
    expect(parseInput({ type: "act", kind: "tax", extra: 1 })).toEqual({ type: "act", kind: "tax" });
    expect(parseInput({ type: "set_options", options: { reactMs: 8000 } })).toEqual({ type: "set_options", options: { reactMs: 8000 } });
  });
});
