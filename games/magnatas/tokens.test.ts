import { describe, expect, it } from "vitest";
import { PICK_DONE_MS, PICK_MS, TOKENS } from "./constants";
import { parseInput, removePlayer } from "./rules";
import { Table } from "./test-helpers";

const picking = (players = 3) => new Table({ players }).do("a", { type: "start" });

describe("escolha das peças", () => {
  it("vem depois das opções, e o relógio da partida só começa depois dela", () => {
    const t = picking();
    expect(t.state).toMatchObject({ phase: "pick", matchEndsAt: null });
    expect(t.host()).toMatchObject({ turnId: null, remainingMs: PICK_MS });
    expect(t.refuse("a", { type: "roll" })).toBeTruthy();
    expect(t.refuse("a", { type: "propose", toId: "b", give: { cash: 1, properties: [], jailCards: 0 }, want: { cash: 0, properties: [], jailCards: 0 } })).toBeTruthy();
  });

  it("a peça é de quem confirma primeiro, e não muda mais", () => {
    const t = picking().do("a", { type: "pick", token: 0 });
    expect(t.refuse("b", { type: "pick", token: 0 })).toBe("A Cartola já foi escolhida! Pegue outra");
    expect(t.refuse("a", { type: "pick", token: 1 })).toBe("Você já escolheu sua peça");
    expect(t.do("b", { type: "pick", token: 1 }).refuse("c", { type: "pick", token: 1 })).toBe("O Carrinho já foi escolhido! Pegue outro");
    expect(t.view("c").seats.map((s) => s.token)).toEqual([0, 1, null]);
  });

  it("com todos prontos mostra o resultado e sorteia a ordem", () => {
    const t = picking(2).do("a", { type: "pick", token: 4 }).do("b", { type: "pick", token: 7 });
    expect(t.state).toMatchObject({ phase: "pick", pickDone: true });
    expect(t.host().remainingMs).toBeNull();
    t.wait(PICK_DONE_MS);
    expect(t.state.phase).toBe("order");
    expect([t.seat("a").token, t.seat("b").token]).toEqual([4, 7]);
    expect(t.state.matchEndsAt).toBe(t.time + 60 * 60_000);
  });

  it("quem não escolhe a tempo recebe uma livre por sorteio", () => {
    const t = picking(8).do("a", { type: "pick", token: 5 }).wait(PICK_MS);
    const tokens = t.state.seats.map((s) => s.token);
    expect(t.state.pickDone).toBe(true);
    expect(t.seat("a").token).toBe(5);
    expect(new Set(tokens).size).toBe(8);
    expect(tokens).not.toContain(null);
  });

  it("quem sai libera a peça e não segura os outros", () => {
    const t = picking().do("a", { type: "pick", token: 2 }).do("b", { type: "pick", token: 3 });
    removePlayer(t.state, "a", t.ctx());
    t.do("c", { type: "pick", token: 2 });
    expect(t.state.pickDone).toBe(true);
    const u = picking().do("a", { type: "pick", token: 2 }).do("b", { type: "pick", token: 3 });
    removePlayer(u.state, "c", u.ctx());
    expect(u.state.pickDone).toBe(true);
    removePlayer(u.state, "b", u.ctx());
    expect(u.state.phase).toBe("final");
  });

  it("só aceita peças que existem", () => {
    expect(parseInput({ type: "pick", token: TOKENS.length - 1 })).toEqual({ type: "pick", token: 11 });
    for (const token of [-1, 1.5, TOKENS.length, "1", null]) expect(parseInput({ type: "pick", token })).toBeNull();
  });
});
