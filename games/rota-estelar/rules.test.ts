import { describe, expect, it } from "vitest";
import { ORBIT, PLANET, PORTAL, SAFE, TUNNEL, orbitSquare, spotOf } from "./board";
import { ACTION_MS } from "./constants";
import { advance, applyInput, createInitialState, moveOptions, parseInput, removePlayer, type Ctx } from "./rules";
import { roomScores, standings } from "./standings";
import type { MatchOptions, State } from "./types";

const IDS = ["a", "b", "c", "d"];

/** A match on the turn of `a`, whose dice come from `dice`. */
function match(ships: Record<string, number[]>, dice: number[], options: Partial<MatchOptions> = {}) {
  const ids = IDS.slice(0, Object.keys(ships).length);
  const state = createInitialState(ids);
  const ctx: Ctx = { now: 0, random: () => ((dice.shift() ?? 1) - 0.5) / 6, configurerId: "a" };
  applyInput(state, "a", { type: "set_options", options }, { ...ctx });
  applyInput(state, "a", { type: "start" }, { ...ctx, random: () => 0 });
  for (const seat of state.seats) seat.ships = [...(ships[seat.playerId] ?? [])];
  const roll = (id = state.turnId) => {
    applyInput(state, id, { type: "roll" }, ctx);
    advance(state, ctx);
  };
  /** Ends the "show" step. */
  const next = () => advance(state, ctx);
  return { state, ctx, roll, next };
}
const shipsOf = (state: State, id: string) => state.seats.find((s) => s.playerId === id)?.ships;
const HOME = [PLANET, PLANET, PLANET, PLANET];

describe("tabuleiro", () => {
  it("52 casas vizinhas, em volta fechada", () => {
    expect(ORBIT).toHaveLength(52);
    expect(new Set(ORBIT.map(String)).size).toBe(52);
    ORBIT.forEach(([r, c], i) => {
      const [r2, c2] = ORBIT[(i + 1) % 52] ?? [99, 99];
      // The corners of the cross are walked diagonally.
      expect(Math.max(Math.abs(r - r2), Math.abs(c - c2)), `casa ${i}`).toBe(1);
    });
  });
  it("segue as coordenadas do documento", () => {
    const at = (i: number) => ORBIT[i];
    expect([at(0), at(4), at(5), at(10), at(11), at(12), at(13), at(17)]).toEqual([[6, 1], [6, 5], [5, 6], [0, 6], [0, 7], [0, 8], [1, 8], [5, 8]]);
    expect([at(18), at(23), at(24), at(25), at(26), at(30), at(31), at(36)]).toEqual([[6, 9], [6, 14], [7, 14], [8, 14], [8, 13], [8, 9], [9, 8], [14, 8]]);
    expect([at(37), at(38), at(39), at(43), at(44), at(49), at(50), at(51)]).toEqual([[14, 7], [14, 6], [13, 6], [9, 6], [8, 5], [8, 0], [7, 0], [6, 0]]);
    expect([TUNNEL[0][0], TUNNEL[0][4], TUNNEL[1][0], TUNNEL[2][0], TUNNEL[3][4]]).toEqual([[7, 1], [7, 5], [1, 7], [7, 13], [9, 7]]);
    expect(SAFE.size).toBe(8);
  });
  it("cenário 4: jogador 3 com progresso 30 está na casa 4", () => {
    expect(orbitSquare(2, 30)).toBe(4);
    expect(spotOf(2, 30, 0)).toEqual({ x: 5.5, y: 6.5 });
  });
});

describe("cenários do documento", () => {
  it("1: tudo no planeta e 4: nada se move e a vez passa", () => {
    const m = match({ a: HOME, b: HOME }, [4]);
    m.roll();
    expect(m.state.outcome).toMatchObject({ kind: "stuck", extra: false });
    m.next();
    expect([shipsOf(m.state, "a"), m.state.turnId, m.state.phase]).toEqual([HOME, "b", "roll"]);
  });
  it("2: do progresso 50 com 1 entra no próprio túnel", () => {
    const m = match({ a: [50, -1, -1, -1], b: HOME }, [1]);
    m.roll();
    expect(shipsOf(m.state, "a")?.[0]).toBe(51);
    expect(spotOf(0, 51, 0)).toEqual({ x: 1.5, y: 7.5 });
  });
  it("3: do progresso 54 chega com 2 e não move com 3 ou mais", () => {
    const { state } = match({ a: [54, -1, -1, -1], b: HOME }, []);
    expect(moveOptions(state, "a", 2)).toMatchObject([{ to: PORTAL }]);
    for (const die of [3, 4, 5]) expect(moveOptions(state, "a", die)).toEqual([]);
    expect(moveOptions(state, "a", 6).map((m) => m.from)).toEqual([PLANET]);
  });
  it("5: parar na casa 8 com adversária não captura", () => {
    // Position 3 (index 2) is on square 8 with progress 34.
    const m = match({ a: [5, -1, -1, -1], b: [34, -1, -1, -1] }, [3]);
    expect(m.state.seats[1]?.position).toBe(2);
    m.roll();
    expect(m.state.outcome).toMatchObject({ extra: false, move: { to: 8, captured: [] } });
    expect(shipsOf(m.state, "b")?.[0]).toBe(34);
  });
  it("6: capturar com um 6 dá só 1 lançamento extra", () => {
    const m = match({ a: [4, 56, 56, 56], b: [36, -1, -1, -1] }, [6, 1]);
    m.roll();
    expect(shipsOf(m.state, "b")).toEqual(HOME);
    m.next();
    expect([m.state.turnId, m.state.phase]).toEqual(["a", "roll"]);
    m.roll();
    m.next();
    expect(m.state.turnId).toBe("b");
  });
  it("7: o terceiro 6 seguido não move nada, e os anteriores valem", () => {
    const m = match({ a: [1, 56, 56, 56], b: HOME }, [6, 6, 6]);
    for (let i = 0; i < 3; i++) {
      m.roll();
      m.next();
    }
    expect(m.state.outcome).toMatchObject({ kind: "third_six", extra: false });
    expect([shipsOf(m.state, "a")?.[0], m.state.turnId]).toEqual([13, "b"]);
  });
  it("8: duas adversárias em casa comum: captura as duas, ou bloqueia com campo de força", () => {
    const ships = () => ({ a: [2, -1, -1, -1], b: [30, 30, -1, -1] });
    const m = match(ships(), [2]);
    m.roll();
    expect(m.state.outcome?.move?.captured).toHaveLength(2);
    expect(shipsOf(m.state, "b")).toEqual(HOME);
    const field = match(ships(), [2], { field: true });
    expect(moveOptions(field.state, "a", 2)).toEqual([]);
    // Cannot cross it either; the owner can.
    expect(moveOptions(field.state, "a", 3)).toEqual([]);
    expect(moveOptions(field.state, "a", 1)).toHaveLength(1);
    expect(moveOptions(field.state, "b", 5)).toHaveLength(1);
  });
  it("9: removido na própria vez não trava a partida", () => {
    const m = match({ a: HOME, b: HOME, c: HOME }, [4, 4]);
    removePlayer(m.state, "a", m.ctx);
    expect([m.state.turnId, m.state.phase, m.state.endsAt]).toEqual(["b", "roll", ACTION_MS]);
    m.roll();
    m.next();
    m.roll();
    m.next();
    expect(m.state.turnId).toBe("b");
  });
});

describe("turno", () => {
  it("naves equivalentes não são escolha; lugares diferentes são", () => {
    const launch = match({ a: HOME, b: HOME }, [6]);
    launch.roll();
    expect([launch.state.phase, shipsOf(launch.state, "a")]).toEqual(["show", [0, -1, -1, -1]]);
    const choice = match({ a: [3, 3, 9, -1], b: HOME }, [6]);
    choice.roll();
    expect(choice.state.phase).toBe("choose");
    expect(moveOptions(choice.state, "a", 6).map((o) => o.ship)).toEqual([0, 2, 3]);
    // The twin of a listed ship is accepted, a finished one is not.
    expect(applyInput(choice.state, "a", { type: "move", ship: 1 }, choice.ctx).ok).toBe(true);
    expect(shipsOf(choice.state, "a")).toEqual([3, 9, 9, -1]);
  });
  it("6 sem movimento válido também lança de novo", () => {
    const m = match({ a: [55, 56, 56, 56], b: HOME }, [6]);
    m.roll();
    expect(m.state.outcome).toMatchObject({ kind: "stuck", extra: true });
  });
  it("número diferente de 6 zera a contagem", () => {
    // 6, capture with 2 (rolls again), 6, 6: never three in a row.
    const m = match({ a: [2, 56, 56, 56], b: [36, -1, -1, -1] }, [6, 2, 6, 6]);
    for (let i = 0; i < 4; i++) {
      m.roll();
      expect(m.state.outcome?.kind).toBe("move");
      m.next();
    }
    expect([m.state.turnId, m.state.sixes]).toEqual(["a", 2]);
  });
  it("campo de força nunca em casa segura", () => {
    const { state } = match({ a: [5, -1, -1, -1], b: [34, 34, -1, -1] }, [], { field: true });
    expect(moveOptions(state, "a", 3)).toHaveLength(1);
    expect(moveOptions(state, "a", 4)).toHaveLength(1);
  });
  it("recusa input fora da vez e da fase", () => {
    const m = match({ a: HOME, b: HOME }, [6]);
    expect(applyInput(m.state, "b", { type: "roll" }, m.ctx).ok).toBe(false);
    expect(applyInput(m.state, "a", { type: "move", ship: 0 }, m.ctx).ok).toBe(false);
    expect(applyInput(m.state, "a", { type: "start" }, m.ctx).ok).toBe(false);
    for (const bad of [null, 1, {}, { type: "move" }, { type: "move", ship: 4 }, { type: "move", ship: 0.5 }, { type: "set_options", options: { quick: 1 } }]) {
      expect(parseInput(bad)).toBeNull();
    }
  });
});

describe("ajuda para sair do planeta", () => {
  const rolls = (m: ReturnType<typeof match>, count: number) =>
    Array.from({ length: count }, () => {
      m.state.turnId = "a";
      m.state.phase = "roll";
      m.state.sixes = 0;
      m.roll();
      return m.state.die;
    });
  it("sem nave em jogo, 4 lançamentos sem 6 garantem o 6 no quinto, e a conta recomeça", () => {
    const m = match({ a: [PORTAL, -1, -1, -1], b: HOME }, []);
    expect(rolls(m, 5)).toEqual([1, 1, 1, 1, 6]);
    expect(shipsOf(m.state, "a")).toEqual([PORTAL, 0, -1, -1]);
    expect(m.state.seats[0]?.dry).toBe(0);
  });
  it("não vale para quem tem nave em jogo", () => {
    const m = match({ a: [0, -1, -1, -1], b: HOME }, []);
    expect(rolls(m, 7)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  it("um 6 natural zera a conta", () => {
    const m = match({ a: HOME, b: HOME }, [1, 1, 1, 6]);
    rolls(m, 4);
    const seat = m.state.seats[0];
    if (seat) seat.ships = [...HOME];
    expect(rolls(m, 5)).toEqual([1, 1, 1, 1, 6]);
  });
});

describe("tempo", () => {
  it("move a mais avançada e, no terceiro turno seguido, remove", () => {
    const m = match({ a: [3, 20, -1, -1], b: HOME, c: HOME }, [2, 1, 1, 2, 1, 1, 2, 1, 1]);
    const turn = () => {
      do advance(m.state, m.ctx);
      while (m.state.phase !== "roll");
    };
    turn();
    expect(shipsOf(m.state, "a")).toEqual([3, 22, -1, -1]);
    m.state.seats.forEach((s) => (s.missed = s.playerId === "a" ? 1 : 0));
    m.roll("b");
    m.next();
    expect(m.state.seats[1]?.missed).toBe(0);
    m.roll("c");
    m.next();
    turn();
    expect(m.state.seats[0]).toMatchObject({ missed: 2, removed: false });
    m.roll("b");
    m.next();
    m.roll("c");
    m.next();
    turn();
    expect([m.state.seats[0]?.removed, m.state.turnId]).toEqual([true, "b"]);
  });
});

describe("fim", () => {
  const almost = [54, 56, 56, 56];
  it("padrão: acaba na quarta nave, sem lançar de novo; empate divide a posição", () => {
    const m = match({ a: [...almost], b: [56, 3, -1, -1], c: [56, 1, 2, -1], d: [55, 50, 40, 30] }, [2]);
    m.roll();
    expect(m.state.outcome).toMatchObject({ finished: true, extra: false });
    m.next();
    expect(m.state.phase).toBe("final");
    expect(standings(m.state).map((s) => [s.playerId, s.place])).toEqual([["a", 1], ["b", 2], ["c", 2], ["d", 4]]);
    expect(roomScores(m.state)).toEqual({ a: 4, b: 3, c: 3, d: 1 });
  });
  it("classificação completa: segue até restar um; quem terminou mantém o lugar ao sair", () => {
    const m = match({ a: [...almost], b: [...almost], c: HOME }, [2, 2], { fullRanking: true });
    m.roll();
    m.next();
    expect(m.state.turnId).toBe("b");
    removePlayer(m.state, "a", m.ctx);
    m.roll();
    m.next();
    expect(m.state.phase).toBe("final");
    expect(standings(m.state).map((s) => s.place)).toEqual([1, 2, 3]);
  });
  it("restou um: ele vence, e o removido fica sem colocação", () => {
    const m = match({ a: [50, 56, 56, -1], b: HOME }, []);
    removePlayer(m.state, "a", m.ctx);
    expect(m.state.phase).toBe("final");
    expect(roomScores(m.state)).toEqual({ b: 2, a: 0 });
  });
  it("partida rápida: 2 naves, uma já na plataforma", () => {
    const state = createInitialState(["a", "b"]);
    const ctx: Ctx = { now: 0, random: () => 0, configurerId: "a" };
    applyInput(state, "a", { type: "set_options", options: { quick: true } }, ctx);
    applyInput(state, "a", { type: "start" }, ctx);
    expect(state.seats.map((s) => s.ships)).toEqual([[0, -1], [0, -1]]);
  });
});
