import { describe, expect, it } from "vitest";
import { LAST_WINDOW_MS } from "./constants";
import { buildDeck } from "./deck";
import {
  canCall,
  canPass,
  createInitialState,
  parseInput,
  playableCards,
  removePlayer,
  startRound,
  timeoutRace,
  timeoutTurn,
} from "./rules";
import { cards, count, ctx, refused, send, stackPile, table } from "./test-helpers";
import type { State } from "./types";

const play = (cardId: string, color?: "coral" | "amber" | "teal" | "violet") =>
  ({ type: "play", cardId, ...(color ? { color } : {}) }) as const;
const FILL = ["violet-1-0", "violet-2-0", "violet-3-0"];

/** Leaves nothing to draw: the other cards stop existing for the test. */
function emptyPile(state: State): void {
  state.drawPile = [];
}

describe("baralho e preparação", () => {
  it("tem 108 cartas na conta certa", () => {
    const deck = buildDeck();
    const n = (kind: string) => deck.filter((c) => c.kind === kind).length;
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);
    expect(deck.filter((c) => c.value === 0)).toHaveLength(4);
    expect([n("number"), n("skip"), n("reverse"), n("draw2"), n("wild"), n("wild4")]).toEqual([76, 8, 8, 8, 4, 4]);
  });

  it("dá 7 cartas e abre com um número, de qualquer embaralhamento", () => {
    for (let seed = 1; seed <= 60; seed++) {
      let x = seed;
      const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
      const s = createInitialState(["a", "b", "c", "d", "e", "f", "g", "h"]);
      startRound(s, { ...ctx(), random });
      expect(s.seatIds.every((id) => count(s, id) === 7)).toBe(true);
      expect(s.discard).toHaveLength(1);
      expect(s.discard[0]).toMatchObject({ kind: "number", color: s.activeColor });
      expect(s.drawPile).toHaveLength(108 - 57);
    }
  });
});

describe("jogadas válidas", () => {
  it("aceita cor, número igual, ação igual e Coringa", () => {
    const s = table({ a: ["coral-1-0", "teal-5-0", "teal-6-0", "wild-0", "wild4-0"], b: FILL }, "coral-5-0");
    expect(playableCards(s, "a").map((c) => c.id)).toEqual(["coral-1-0", "teal-5-0", "wild-0"]);
    const t = table({ a: ["teal-skip-0", "teal-reverse-0"], b: FILL }, "coral-skip-0");
    expect(playableCards(t, "a").map((c) => c.id)).toEqual(["teal-skip-0"]);
    expect(playableCards(t, "b")).toEqual([]);
  });

  it("cenário 2: Coringa +4 é recusado com carta da cor ativa, e só por isso", () => {
    const s = table({ a: ["coral-1-0", "wild4-0"], b: FILL }, "coral-5-0");
    expect(refused(s, "a", { ...play("wild4-0", "teal") })).toContain("+4");
    const t = table({ a: ["teal-5-0", "wild-0", "wild4-0"], b: FILL }, "coral-5-0");
    send(t, "a", play("wild4-0", "teal"));
    expect(count(t, "b")).toBe(7);
    expect(t.activeColor).toBe("teal");
  });

  it("coringa pede cor, e depois dele só vale a cor escolhida ou outro coringa", () => {
    const s = table({ a: ["wild-0", ...FILL], b: ["coral-5-0", "teal-2-0", "wild-1", "wild4-0"] }, "coral-5-1");
    expect(refused(s, "a", play("wild-0"))).toBe("Escolha uma cor.");
    send(s, "a", play("wild-0", "teal"));
    expect(playableCards(s, "b").map((c) => c.id)).toEqual(["teal-2-0", "wild-1"]);
  });
});

describe("efeitos", () => {
  it("cenário 1: com 2 jogadores, Inverter faz jogar de novo", () => {
    const s = table({ a: ["coral-reverse-0", ...FILL], b: FILL }, "coral-5-0");
    const seq = s.turnSeq;
    send(s, "a", play("coral-reverse-0"));
    expect([s.turnId, s.turnSeq]).toEqual(["a", seq + 1]);
  });

  it("Inverter com 3 muda o sentido; Pular pula um", () => {
    const s = table({ a: ["coral-reverse-0", ...FILL], b: FILL, c: ["coral-skip-0", ...FILL] }, "coral-5-0");
    send(s, "a", play("coral-reverse-0"));
    expect([s.turnId, s.direction]).toEqual(["c", -1]);
    send(s, "c", play("coral-skip-0"));
    expect(s.turnId).toBe("a");
  });

  it("+2 faz o próximo comprar 2 e perder a vez", () => {
    const s = table({ a: ["coral-draw2-0", ...FILL], b: FILL, c: FILL }, "coral-5-0");
    send(s, "a", play("coral-draw2-0"));
    expect([count(s, "b"), s.turnId]).toEqual([5, "c"]);
  });
});

describe("comprar e passar", () => {
  it("cenário 3: depois de comprar, só a carta comprada pode ser jogada", () => {
    const s = table({ a: ["coral-1-0", "coral-2-0"], b: FILL }, "coral-5-0");
    stackPile(s, "coral-9-0");
    expect(refused(s, "a", { type: "pass" })).not.toBeNull();
    send(s, "a", { type: "draw" });
    expect(playableCards(s, "a").map((c) => c.id)).toEqual(["coral-9-0"]);
    expect(refused(s, "a", play("coral-1-0"))).toContain("comprou");
    expect(refused(s, "a", { type: "draw" })).not.toBeNull();
    send(s, "a", { type: "pass" });
    expect(s.turnId).toBe("b");
  });

  it("carta comprada que não serve passa a vez sozinha", () => {
    const s = table({ a: ["coral-1-0"], b: FILL }, "coral-5-0");
    stackPile(s, "teal-9-0");
    send(s, "a", { type: "draw" });
    expect([s.turnId, count(s, "a")]).toEqual(["b", 2]);
  });

  it("+4 comprado não vale se a mão tem a cor ativa", () => {
    const s = table({ a: ["coral-1-0"], b: FILL }, "coral-5-0");
    stackPile(s, "wild4-0");
    send(s, "a", { type: "draw" });
    expect(s.turnId).toBe("b");
  });

  it("regra opcional: compra até sair uma válida", () => {
    const s = table({ a: ["teal-1-0"], b: FILL }, "coral-5-0", { drawUntil: true });
    stackPile(s, "teal-9-0", "amber-8-0", "coral-3-0");
    const events = send(s, "a", { type: "draw" });
    expect(events).toMatchObject([{ type: "drew", count: 3 }]);
    expect(s.drawnId).toBe("coral-3-0");
  });

  it("regra opcional: sem nenhuma válida, compra tudo e passa", () => {
    const s = table({ a: ["teal-1-0"], b: FILL }, "coral-5-0", { drawUntil: true });
    s.drawPile = cards("teal-9-0", "amber-8-0");
    send(s, "a", { type: "draw" });
    expect([count(s, "a"), s.turnId]).toEqual([3, "b"]);
  });
});

describe("Last!", () => {
  const start = () => table({ a: ["coral-1-0", "coral-2-0"], b: FILL, c: FILL }, "coral-5-0");

  it("cenário 5: vale o primeiro a chegar", () => {
    const s = start();
    send(s, "a", play("coral-1-0"), 1000);
    send(s, "a", { type: "call" }, 1500);
    expect(send(s, "b", { type: "denounce" }, 1500)).toEqual([]);
    expect([count(s, "a"), s.calledIds]).toEqual([1, ["a"]]);

    const t = start();
    send(t, "a", play("coral-1-0"), 1000);
    send(t, "b", { type: "denounce" }, 1500);
    expect(count(t, "a")).toBe(3);
    expect(refused(t, "a", { type: "call" }, 1500)).not.toBeNull();
    expect(send(t, "c", { type: "denounce" }, 1500)).toEqual([]);
    expect(count(t, "a")).toBe(3);
  });

  it("o prazo é de 3 segundos, para os dois lados", () => {
    const s = start();
    send(s, "a", play("coral-1-0"), 1000);
    expect(canCall(s, "a", 1000 + LAST_WINDOW_MS)).toBe(true);
    expect(canCall(s, "a", 1001 + LAST_WINDOW_MS)).toBe(false);
    expect(send(s, "b", { type: "denounce" }, 1001 + LAST_WINDOW_MS)).toEqual([]);
    expect(count(s, "a")).toBe(1);
  });

  it("avisar com 2 cartas na vez protege; sem jogar, o aviso é descartado", () => {
    const s = start();
    send(s, "a", { type: "call" });
    send(s, "a", play("coral-1-0"));
    expect(send(s, "b", { type: "denounce" })).toEqual([]);
    expect(s.calledIds).toEqual(["a"]);

    const t = start();
    send(t, "a", { type: "call" });
    stackPile(t, "teal-9-0");
    send(t, "a", { type: "draw" });
    expect(t.calledIds).toEqual([]);

    const u = start();
    emptyPile(u);
    send(u, "a", { type: "call" });
    send(u, "a", { type: "pass" });
    expect(u.calledIds).toEqual([]);
  });

  it("só na vez com 2 cartas; denunciar a si mesmo não faz nada", () => {
    const s = table({ a: FILL, b: ["coral-1-0", "coral-2-0"] }, "coral-5-0");
    expect(refused(s, "b", { type: "call" })).not.toBeNull();
    const t = start();
    send(t, "a", play("coral-1-0"));
    expect(send(t, "a", { type: "denounce" })).toEqual([]);
  });

  it("comprar encerra a janela e o aviso", () => {
    const s = table({ a: ["coral-1-0", "coral-2-0"], b: ["coral-draw2-0", ...FILL] }, "coral-5-0");
    send(s, "a", play("coral-1-0"));
    send(s, "b", play("coral-draw2-0"));
    expect([count(s, "a"), s.windows, canCall(s, "a", 0)]).toEqual([3, {}, false]);
  });
});

describe("fim do monte", () => {
  it("cenário 6: recicla mantendo o topo e a cor ativa", () => {
    const s = table({ a: ["wild-0", ...FILL], b: ["coral-1-0"] }, "coral-5-0");
    send(s, "a", play("wild-0", "teal"));
    s.drawPile = cards("amber-9-0");
    send(s, "b", { type: "draw" });
    expect([s.discard.map((c) => c.id), s.activeColor]).toEqual([["wild-0"], "teal"]);
    expect(s.drawPile.map((c) => c.id)).toEqual(["coral-5-0"]);
  });

  it("compra o que houver e perdoa o resto", () => {
    const s = table({ a: ["wild4-0", ...FILL], b: ["coral-1-0"] }, "coral-5-0");
    s.drawPile = cards("amber-9-0");
    send(s, "a", play("wild4-0", "teal"));
    expect([count(s, "b"), s.turnId]).toEqual([3, "a"]);
  });

  it("todos passam sem cartas: rodada travada, vence a mão mais leve, com empate", () => {
    const s = table({ a: ["teal-1-0"], b: ["amber-1-0"], c: ["wild-0"] }, "coral-5-0");
    emptyPile(s);
    expect(canPass(s, "a")).toBe(true);
    expect(refused(s, "a", { type: "draw" })).not.toBeNull();
    for (const id of ["a", "b", "c"]) send(s, id, { type: "pass" });
    expect(s.phase).toBe("final");
    expect(s.winnerIds).toEqual(["a", "b"]);
    expect([s.points.a, s.points.b, s.points.c]).toEqual([50, 50, 0]);
  });

  it("uma carta jogada no meio zera a sequência de passes", () => {
    const s = table({ a: ["teal-1-0", "coral-2-0"], b: ["amber-1-0", "coral-3-0", "teal-4-0"] }, "coral-5-0");
    emptyPile(s);
    send(s, "a", { type: "pass" });
    send(s, "b", play("coral-3-0"));
    expect(s.passedIds).toEqual([]);
    expect(s.phase).toBe("playing");
  });
});

describe("fim da rodada", () => {
  it("cenário 4: terminar com +2 faz o próximo comprar antes da contagem", () => {
    const s = table({ a: ["coral-draw2-0"], b: ["teal-3-0"], c: ["teal-skip-0"] }, "coral-5-0");
    stackPile(s, "amber-9-0", "wild-0");
    send(s, "a", play("coral-draw2-0"));
    expect(s.result?.lines.find((l) => l.playerId === "b")).toMatchObject({ handPoints: 62 });
    expect([s.phase, s.points.a]).toEqual(["final", 82]);
  });

  it("a última carta coringa não pede cor", () => {
    const s = table({ a: ["wild4-0"], b: ["teal-3-0"] }, "coral-5-0");
    send(s, "a", play("wild4-0"));
    expect(s.winnerIds).toEqual(["a"]);
    expect(s.result?.lines.find((l) => l.playerId === "b")?.hand).toHaveLength(5);
  });

  it("por pontos: joga até a meta, e empate no topo pede outra rodada", () => {
    const s = table({ a: ["coral-1-0"], b: ["wild-0"] }, "coral-5-0", { mode: "points", target: 200 });
    send(s, "a", play("coral-1-0"));
    expect([s.phase, s.points.a]).toEqual(["round_end", 50]);
    expect(refused(s, "b", { type: "next_round" })).not.toBeNull();
    send(s, "a", { type: "next_round" });
    expect([s.phase, s.round]).toEqual(["playing", 2]);

    const t = table({ a: ["teal-1-0"], b: ["amber-1-0"], c: ["wild-0"] }, "coral-5-0", { mode: "points", target: 200 });
    t.points = { a: 160, b: 160, c: 0 };
    emptyPile(t);
    for (const id of ["a", "b", "c"]) send(t, id, { type: "pass" });
    expect([t.phase, t.points.a, t.points.b]).toEqual(["round_end", 210, 210]);
  });
});

describe("tempo e abandono", () => {
  it("o relógio compra 1 e passa; se já comprou, só passa", () => {
    const s = table({ a: ["teal-1-0"], b: FILL }, "coral-5-0", { drawUntil: true });
    stackPile(s, "coral-9-0");
    timeoutTurn(s, ctx());
    expect([count(s, "a"), s.turnId]).toEqual([2, "b"]);

    const t = table({ a: ["teal-1-0"], b: FILL }, "coral-5-0");
    stackPile(t, "coral-9-0");
    send(t, "a", { type: "draw" });
    timeoutTurn(t, ctx());
    expect([count(t, "a"), t.turnId]).toEqual([2, "b"]);
  });

  it("cenário 7: 3 turnos seguidos perdidos removem o jogador sem travar", () => {
    const s = table({ a: FILL, b: ["teal-1-0"], c: ["teal-2-0"] }, "coral-5-0");
    const total = () => s.drawPile.length + s.discard.length + Object.values(s.hands).flat().length;
    const before = total();
    for (let i = 0; i < 3; i++) {
      s.turnId = "a";
      timeoutTurn(s, ctx());
    }
    expect([s.removedIds, s.turnId, s.phase]).toEqual([["a"], "b", "playing"]);
    expect(total()).toBe(before);
  });

  it("comprar e deixar o tempo acabar também conta como turno perdido; jogar zera", () => {
    const s = table({ a: ["coral-1-0", ...FILL], b: FILL, c: FILL }, "coral-5-0");
    for (let i = 0; i < 2; i++) {
      s.turnId = "a";
      s.drawnId = null;
      stackPile(s, `coral-${i + 6}-0`);
      send(s, "a", { type: "draw" });
      timeoutTurn(s, ctx());
    }
    expect(s.missed.a).toBe(2);
    s.turnId = "a";
    send(s, "a", play("coral-1-0"));
    expect(s.missed.a).toBe(0);
  });

  it("restou um: vence a partida, mesmo no modo por pontos", () => {
    const s = table({ a: FILL, b: ["teal-1-0"] }, "coral-5-0", { mode: "points" });
    removePlayer(s, "a", ctx());
    expect([s.phase, s.winnerIds]).toEqual(["final", ["b"]]);
  });
});

describe("acumular compras", () => {
  const stack = { stack: true };

  it("cenário 8: +2 sobre +2 faz o seguinte comprar 4", () => {
    const s = table(
      { a: ["coral-draw2-0", ...FILL], b: ["teal-draw2-0", ...FILL], c: ["coral-1-0", "wild4-0"] },
      "coral-5-0",
      stack,
    );
    send(s, "a", play("coral-draw2-0"));
    expect([s.turnId, count(s, "b")]).toEqual(["b", 4]);
    send(s, "b", play("teal-draw2-0"));
    expect(playableCards(s, "c")).toEqual([]);
    send(s, "c", { type: "draw" });
    expect([count(s, "c"), s.turnId, s.pending]).toEqual([6, "a", null]);
  });

  it("+4 responde +4 mesmo com carta da cor ativa", () => {
    const s = table({ a: ["wild4-0", ...FILL], b: ["teal-1-0", "wild4-1", "teal-2-0"] }, "coral-5-0", stack);
    send(s, "a", play("wild4-0", "teal"));
    expect(playableCards(s, "b").map((c) => c.id)).toEqual(["wild4-1"]);
    send(s, "b", play("wild4-1", "coral"));
    expect(s.pending).toEqual({ kind: "wild4", count: 8 });
  });

  it("terminar com carta de compra: o próximo compra o total, sem responder", () => {
    const s = table({ a: ["coral-draw2-0", ...FILL], b: ["teal-draw2-0"] }, "coral-5-0", stack);
    s.hands.a?.push(...cards("violet-draw2-0"));
    send(s, "a", play("coral-draw2-0"));
    send(s, "b", play("teal-draw2-0"));
    expect([s.phase, count(s, "a")]).toEqual(["final", 8]);
  });

  it("tempo esgotado compra o total; quem sai leva a dívida", () => {
    const hands = { a: ["coral-draw2-0", ...FILL], b: ["teal-draw2-0", "teal-1-0"], c: ["amber-1-0"] };
    const s = table(hands, "coral-5-0", stack);
    send(s, "a", play("coral-draw2-0"));
    timeoutTurn(s, ctx());
    expect([count(s, "b"), s.turnId, s.pending]).toEqual([4, "c", null]);

    const t = table(hands, "coral-5-0", stack);
    send(t, "a", play("coral-draw2-0"));
    removePlayer(t, "b", ctx());
    expect([t.turnId, t.pending, count(t, "c")]).toEqual(["c", null, 1]);
  });
});

describe("corrida do 9", () => {
  const nines = { nines: true };
  const start = (options = {}) =>
    table({ a: ["coral-9-0", ...FILL], b: ["teal-1-0"], c: ["teal-2-0"] }, "coral-5-0", { ...nines, ...options });

  it("o último a tocar compra 2, e só então a vez anda", () => {
    const s = start();
    send(s, "a", play("coral-9-0"));
    expect(playableCards(s, "a")).toEqual([]);
    expect(refused(s, "b", { type: "draw" })).toContain("monte");
    send(s, "c", { type: "tap" });
    send(s, "c", { type: "tap" });
    expect(s.race?.tappedIds).toEqual(["c"]);
    send(s, "a", { type: "tap" });
    expect([s.race, count(s, "a"), count(s, "b"), count(s, "c"), s.turnId]).toEqual([null, 3, 3, 1, "b"]);
  });

  it("no fim do tempo, todos os que faltaram compram; a vitória com 9 não tem corrida", () => {
    const s = start();
    send(s, "a", play("coral-9-0"));
    send(s, "a", { type: "tap" });
    timeoutRace(s, ctx());
    expect([count(s, "a"), count(s, "b"), count(s, "c")]).toEqual([3, 3, 3]);

    const t = table({ a: ["coral-9-0"], b: FILL }, "coral-5-0", nines);
    send(t, "a", play("coral-9-0"));
    expect([t.phase, t.race]).toEqual(["final", null]);
  });

  it("quem sai no meio não trava a corrida, mesmo sendo quem jogou o 9", () => {
    const s = start();
    send(s, "a", play("coral-9-0"));
    send(s, "b", { type: "tap" });
    removePlayer(s, "a", ctx());
    expect([s.race, count(s, "c"), s.turnId]).toEqual([null, 3, "b"]);
  });
});

describe("corte", () => {
  const start = (options = {}) =>
    table({ a: FILL, b: FILL, c: ["coral-5-1", "coral-6-0", "teal-5-0", "teal-1-0"] }, "coral-5-0", options);

  it("só a carta idêntica, e o jogo segue a partir de quem cortou", () => {
    expect(refused(start(), "c", play("coral-5-1"))).toBe("Não é a sua vez.");
    const s = start({ cut: true });
    expect(playableCards(s, "c").map((c) => c.id)).toEqual(["coral-5-1"]);
    expect(refused(s, "c", play("teal-5-0"))).toContain("idêntica");
    expect(send(s, "c", play("coral-5-1"))).toMatchObject([{ type: "played", cut: true }]);
    expect(s.turnId).toBe("a");
    expect(send(s, "a", { type: "draw" })).toHaveLength(1);
  });

  it("cortar com a última carta vence", () => {
    const s = table({ a: FILL, b: ["coral-5-1"] }, "coral-5-0", { cut: true });
    send(s, "b", play("coral-5-1"));
    expect(s.winnerIds).toEqual(["b"]);
  });

  it("com compra esperando resposta, só corta se acumular", () => {
    const hands = { a: ["coral-draw2-0", ...FILL], b: ["teal-1-0"], c: ["coral-draw2-1", "teal-2-0", "teal-3-0"] };
    const s = table(hands, "coral-5-0", { cut: true, block: true });
    send(s, "a", play("coral-draw2-0"));
    expect(playableCards(s, "c")).toEqual([]);
    const t = table(hands, "coral-5-0", { cut: true, stack: true });
    send(t, "a", play("coral-draw2-0"));
    send(t, "c", play("coral-draw2-1"));
    expect([t.pending?.count, t.turnId]).toEqual([4, "a"]);
  });
});

describe("bloquear +2 e +4", () => {
  const hands = { a: ["coral-draw2-0", ...FILL], b: ["teal-skip-0", "teal-draw2-0", "teal-1-0"], c: FILL };

  it("um Pular de qualquer cor cancela a compra e não pula ninguém", () => {
    const s = table(hands, "coral-5-0", { block: true });
    send(s, "a", play("coral-draw2-0"));
    expect(playableCards(s, "b").map((c) => c.id)).toEqual(["teal-skip-0"]);
    expect(send(s, "b", play("teal-skip-0"))).toMatchObject([{ type: "played" }, { type: "blocked", count: 2 }]);
    expect([s.pending, s.turnId, s.activeColor, count(s, "b")]).toEqual([null, "c", "teal", 2]);
  });

  it("sem bloquear, compra e perde a vez; com acumular, valem as duas respostas", () => {
    const s = table(hands, "coral-5-0", { block: true });
    send(s, "a", play("coral-draw2-0"));
    send(s, "b", { type: "draw" });
    expect([count(s, "b"), s.turnId]).toEqual([5, "c"]);
    const t = table(hands, "coral-5-0", { block: true, stack: true });
    send(t, "a", play("coral-draw2-0"));
    expect(playableCards(t, "b")).toHaveLength(2);
  });
});

describe("troca de mãos no 0", () => {
  it("todos passam a mão no sentido do jogo, e quem recebe 1 carta precisa avisar", () => {
    const hands = { a: ["coral-0-0", "violet-1-0"], b: ["teal-1-0", "teal-2-0"], c: FILL };
    const ids = (s: State, id: string) => s.hands[id]?.map((c) => c.id);
    const s = table(hands, "coral-5-0", { swapZero: true });
    send(s, "a", { type: "call" });
    send(s, "a", play("coral-0-0"), 1000);
    expect([ids(s, "a"), ids(s, "b"), ids(s, "c")]).toEqual([FILL, ["violet-1-0"], ["teal-1-0", "teal-2-0"]]);
    expect([s.calledIds, s.windows, s.turnId]).toEqual([[], { b: 1000 + LAST_WINDOW_MS }, "b"]);

    const t = table(hands, "coral-5-0", { swapZero: true });
    t.direction = -1;
    send(t, "a", play("coral-0-0"));
    expect([ids(t, "c"), ids(t, "a")]).toEqual([["violet-1-0"], ["teal-1-0", "teal-2-0"]]);
  });

  it("quem fica sem cartas com o 0 vence sem trocar", () => {
    const s = table({ a: ["coral-0-0"], b: FILL }, "coral-5-0", { swapZero: true });
    send(s, "a", play("coral-0-0"));
    expect([s.winnerIds, count(s, "b")]).toEqual([["a"], 3]);
  });
});

describe("descarte em massa", () => {
  const mass = (cardId: string, ...extraIds: string[]) => ({ type: "play", cardId, extraIds }) as const;
  const hands = { a: ["coral-3-0", "teal-3-0", "violet-3-1", "coral-7-0", "coral-skip-0", "wild-0"], b: FILL };

  it("mesmo número: a última fica por cima e define a cor", () => {
    const s = table(hands, "coral-5-0", { mass: "number" });
    expect(refused(s, "a", mass("teal-3-0", "coral-3-0"))).not.toBeNull();
    expect(refused(s, "a", mass("coral-3-0", "coral-7-0"))).toContain("juntas");
    expect(refused(s, "a", mass("coral-3-0", "teal-3-0", "teal-3-0"))).toContain("juntas");
    expect(refused(s, "a", mass("coral-3-0", "violet-3-0"))).toContain("juntas");
    expect(send(s, "a", mass("coral-3-0", "violet-3-1", "teal-3-0"))).toMatchObject([{ count: 3 }]);
    expect([count(s, "a"), s.activeColor, s.discard.at(-1)?.id]).toEqual([3, "teal", "teal-3-0"]);
  });

  it("mesma cor: só números; desligada, recusa", () => {
    const s = table(hands, "coral-5-0", { mass: "color" });
    expect(refused(s, "a", mass("coral-3-0", "coral-skip-0"))).not.toBeNull();
    expect(refused(s, "a", mass("coral-3-0", "teal-3-0"))).not.toBeNull();
    send(s, "a", mass("coral-3-0", "coral-7-0"));
    expect(count(s, "a")).toBe(4);
    expect(refused(table(hands, "coral-5-0"), "a", mass("coral-3-0", "teal-3-0"))).not.toBeNull();
  });

  it("vale para a corrida do 9, e ficar com 1 carta abre o prazo do Last!", () => {
    const s = table({ a: ["coral-9-0", "teal-9-0", "teal-1-0"], b: FILL }, "coral-5-0", { mass: "number", nines: true });
    send(s, "a", mass("coral-9-0", "teal-9-0"), 1000);
    expect([s.race !== null, s.windows]).toEqual([true, { a: 1000 + LAST_WINDOW_MS }]);
  });

  it("depois de comprar, só a carta comprada", () => {
    const s = table({ a: ["teal-3-0", "violet-1-1"], b: FILL }, "coral-5-0", { mass: "number" });
    stackPile(s, "coral-3-0");
    send(s, "a", { type: "draw" });
    expect(refused(s, "a", mass("coral-3-0", "teal-3-0"))).not.toBeNull();
  });
});

describe("parseInput", () => {
  it("rejeita formatos inválidos", () => {
    const options = { mode: "quick", target: 500, stack: false, drawUntil: true };
    expect(parseInput({ type: "set_options", options })).toEqual({ type: "set_options", options });
    expect(parseInput({ type: "set_options", options: { stack: true } })).toEqual({
      type: "set_options",
      options: { stack: true },
    });
    for (const bad of [
      null,
      "draw",
      { type: "x" },
      { type: "play" },
      { type: "play", cardId: "wild-0", color: "red" },
      { type: "set_options", options: { ...options, target: 100 } },
      { type: "set_options", options: { ...options, stack: 1 } },
      { type: "set_options", options: { cut: "sim" } },
      { type: "set_options", options: { mass: "all" } },
      { type: "play", cardId: "wild-0", extraIds: "x" },
      { type: "play", cardId: "wild-0", extraIds: [1] },
    ])
      expect(parseInput(bad)).toBeNull();
  });
});
