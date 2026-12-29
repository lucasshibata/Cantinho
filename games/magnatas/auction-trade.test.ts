import { describe, expect, it } from "vitest";
import { AUCTION_MS, AUCTION_RESULT_MS, TRADE_MS } from "./constants";
import { parseInput } from "./rules";
import { Table } from "./test-helpers";
import type { Goods } from "./types";

const table = (options = {}) => new Table(options).start();
const goods = (cash = 0, properties: number[] = [], jailCards = 0): Goods => ({
  cash,
  properties,
  jailCards,
});

const auction = () => table().roll(1, 2).do("a", { type: "decline" });

describe("leilão", () => {
  it("abre ao recusar, com todos, inclusive quem recusou e o preso", () => {
    const t = auction();
    t.seat("b").jailed = true;
    expect(t.state.phase).toBe("auction");
    expect(t.host().remainingMs).toBe(AUCTION_MS);
    t.do("a", { type: "bid", price: 0, raise: 10 }).do("b", { type: "bid", price: 10, raise: 50 });
    t.timeout();
    expect(t.holding(3).ownerId).toBe("b");
    expect(t.seat("b").cash).toBe(1440);
    expect(t.state.limitMs).toBe(AUCTION_RESULT_MS);
    t.settle();
    expect(t.state.phase).toBe("free");
    expect(t.state.turnId).toBe("a");
  });

  it("quem recusou ganha 20% do lance de outra pessoa, mas não do próprio", () => {
    const t = auction().do("b", { type: "bid", price: 0, raise: 50 }).do("c", { type: "bid", price: 50, raise: 50 }).timeout();
    expect([t.seat("a").cash, t.seat("b").cash, t.seat("c").cash]).toEqual([1520, 1500, 1400]);
    expect(t.state.log.at(-1)).toMatchObject({ type: "bought", commission: { toId: "a", amount: 20 } });
    const own = auction().do("a", { type: "bid", price: 0, raise: 50 }).timeout();
    expect(own.seat("a").cash).toBe(1450);
    expect(own.state.log.at(-1)).toMatchObject({ playerId: "a", commission: null });
  });

  it("sem comissão nos bens de quem saiu, nem para quem recusou e saiu", () => {
    const t = table().give("c", 5);
    t.do("c", { type: "quit" });
    expect(t.state.auction).toMatchObject({ property: 5, declinedBy: null });
    t.do("b", { type: "bid", price: 0, raise: 100 }).timeout();
    expect(t.seat("a").cash).toBe(1500);
    const gone = auction().do("b", { type: "bid", price: 0, raise: 100 });
    gone.do("a", { type: "quit" });
    gone.timeout();
    expect(gone.seat("a").cash).toBe(0);
    expect(gone.seat("b").cash).toBe(1400);
  });

  it("sem lances continua com o banco; desligado, nem começa", () => {
    const t = auction().timeout().settle();
    expect(t.holding(3).ownerId).toBeNull();
    expect(t.state.log.at(-1)?.type).toBe("unsold");
    const off = table({ options: { auction: false } })
      .roll(1, 2)
      .do("a", { type: "decline" });
    expect(off.state.phase).toBe("free");
  });

  it("critério 7: lances simultâneos deixam um só líder e ninguém passa do saldo", () => {
    const t = auction();
    t.do("b", { type: "bid", price: 0, raise: 10 });
    expect(t.refuse("c", { type: "bid", price: 0, raise: 10 })).toBe("O lance já mudou");
    expect(t.state.auction).toMatchObject({ price: 10, leaderId: "b" });
    t.refuse("b", { type: "bid", price: 10, raise: 10 });
    t.seat("c").cash = 55;
    expect(t.refuse("c", { type: "bid", price: 10, raise: 50 })).toBe("Faltam $5");
    t.refuse("c", { type: "bid", price: 10, raise: 11 });
    t.do("c", { type: "bid", price: 10, raise: 10 });
  });

  it("um lance tardio volta o contador a 6 s", () => {
    const t = auction();
    const step = t.state.stepSeq;
    t.time += 1_000;
    t.do("b", { type: "bid", price: 0, raise: 10 });
    expect(t.host().remainingMs).toBe(14_000);
    expect(t.state.stepSeq).toBe(step);
    t.time += 12_000;
    t.do("c", { type: "bid", price: 10, raise: 10 });
    expect(t.host().remainingMs).toBe(6_000);
    expect(t.state.stepSeq).toBeGreaterThan(step);
  });

  it("o relógio do turno pausa durante o leilão causado por outro", () => {
    const t = table().give("c", 1, 5).place("a", 2).roll(1, 3);
    t.do("a", { type: "buy" });
    t.time += 20_000;
    t.do("c", { type: "quit" });
    t.wait(2 * (AUCTION_MS + AUCTION_RESULT_MS));
    expect(t.state.phase).toBe("free");
    expect(t.host().remainingMs).toBe(40_000);
  });
});

describe("trocas", () => {
  const setup = () => table().give("a", 1, 3).give("b", 6).giveJailCard("b");
  const propose = (t: Table, give = goods(100, [1]), want = goods(0, [6], 1)) =>
    t.do("a", { type: "propose", toId: "b", give, want });
  const id = (t: Table) => t.state.trade?.id ?? 0;

  it("os termos são secretos até o aceite", () => {
    const t = propose(setup());
    expect(t.host().trade).toEqual({ proposerId: "a", responderId: "b" });
    expect(t.view("c").myTrade).toBeNull();
    for (const view of [t.host(), t.view("c")])
      expect(JSON.stringify(view)).not.toContain('"give"');
    expect(t.view("b").myTrade?.give).toEqual(goods(100, [1]));
    expect(t.view("a").myTrade?.id).toBe(id(t));
  });

  it("aceita e transfere tudo de uma vez, hipoteca inclusa", () => {
    const t = setup();
    t.holding(1).mortgaged = true;
    propose(t);
    t.do("b", { type: "answer", tradeId: id(t), accept: true });
    expect(t.holding(1)).toMatchObject({ ownerId: "b", mortgaged: true });
    expect(t.holding(6).ownerId).toBe("a");
    expect([t.seat("a").cash, t.seat("b").cash]).toEqual([1400, 1600]);
    expect([t.seat("a").jailCards.length, t.seat("b").jailCards.length]).toEqual([1, 0]);
    expect(t.state.log.at(-1)?.type).toBe("traded");
    expect(t.state.phase).toBe("roll");
  });

  it("critério 8: se os bens mudaram, nada é transferido", () => {
    const t = propose(setup());
    t.seat("a").cash = 50;
    t.do("b", { type: "answer", tradeId: id(t), accept: true });
    expect(t.holding(1).ownerId).toBe("a");
    expect(t.holding(6).ownerId).toBe("b");
    expect([t.seat("a").cash, t.seat("b").cash]).toEqual([50, 1500]);
    expect(t.state.log.at(-1)?.type).toBe("trade_void");
    expect(t.state.phase).toBe("roll");
  });

  it("critério 6: não troca terreno de grupo com construções", () => {
    const t = setup();
    t.holding(1).level = 1;
    expect(
      t.refuse("a", { type: "propose", toId: "b", give: goods(0, [3]), want: goods() }),
    ).toContain("construções");
    expect(t.view("c").untradable).toEqual([1, 3]);
  });

  it("recusa o que não existe, o vazio e o que não é de quem oferece", () => {
    const t = setup();
    const bad = [
      { toId: "a", give: goods(1), want: goods() },
      { toId: "z", give: goods(1), want: goods() },
      { toId: "b", give: goods(), want: goods() },
      { toId: "b", give: goods(9999), want: goods() },
      { toId: "b", give: goods(0, [6]), want: goods() },
      { toId: "b", give: goods(0, [1, 1]), want: goods() },
      { toId: "b", give: goods(0, [], 1), want: goods() },
    ];
    for (const offer of bad) t.refuse("a", { type: "propose", ...offer });
    t.refuse("b", { type: "propose", toId: "a", give: goods(1), want: goods() });
  });

  it("contraproposta troca os lados, não conta, e a velha proposta não vale mais", () => {
    const t = propose(setup());
    const first = id(t);
    t.refuse("a", { type: "answer", tradeId: first, accept: true });
    t.do("b", { type: "counter", tradeId: first, give: goods(0, [6]), want: goods(500, [1]) });
    expect(t.state.trade).toMatchObject({ proposerId: "b", responderId: "a" });
    expect(t.host().remainingMs).toBe(TRADE_MS);
    t.refuse("a", { type: "answer", tradeId: first, accept: true });
    t.refuse("b", { type: "answer", tradeId: id(t), accept: true });
    expect(t.state.proposals).toBe(1);
    t.do("a", { type: "answer", tradeId: id(t), accept: true });
    expect([t.seat("a").cash, t.holding(6).ownerId]).toEqual([1000, "a"]);
  });

  it("no máximo 3 propostas por turno; tempo esgotado recusa e devolve o relógio", () => {
    const t = setup();
    t.time += 10_000;
    for (let i = 0; i < 3; i++) propose(t).timeout();
    expect(t.state.log.at(-1)?.type).toBe("trade_refused");
    expect(t.host().remainingMs).toBe(35_000);
    expect(t.view("a").proposeBlocked).toContain("3 propostas");
    t.refuse("a", { type: "propose", toId: "b", give: goods(1), want: goods() });
  });

  it("troca na dívida paga e segue", () => {
    const t = setup().give("c", 39);
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    t.time += 20_000;
    t.do("a", { type: "propose", toId: "b", give: goods(0, [1]), want: goods(200) });
    expect(t.state.phase).toBe("trade");
    t.do("b", { type: "answer", tradeId: id(t), accept: false });
    expect(t.state.phase).toBe("debt");
    expect(t.host().remainingMs).toBe(70_000);
    t.do("a", { type: "propose", toId: "b", give: goods(0, [1]), want: goods(200) });
    t.do("b", { type: "answer", tradeId: id(t), accept: true });
    expect(t.state.phase).toBe("free");
    expect([t.seat("a").cash, t.seat("c").cash]).toEqual([160, 1540]);
  });

  it("responder desconectado recusa em 10 s", () => {
    const t = propose(setup()).drop("b").wait(10_000);
    expect(t.state.phase).toBe("roll");
  });
});

describe("critério 11: reconectar restaura a decisão pendente", () => {
  const check = (t: Table, id: string) => {
    const before = t.view(id);
    t.drop(id);
    t.time += 2_000;
    t.reconnect(id);
    const after = t.view(id);
    const clocks = { remainingMs: 0, matchRemainingMs: 0 };
    expect({ ...after, ...clocks }).toEqual({ ...before, ...clocks });
    expect(after.remainingMs).toBe((before.remainingMs ?? 0) - 2_000);
  };

  it("no meio do turno, do leilão, da troca e da dívida", () => {
    check(table().roll(1, 2), "a");
    check(auction(), "b");
    check(table().do("a", { type: "propose", toId: "b", give: goods(5), want: goods() }), "b");
    const debt = table().give("b", 39).give("a", 21);
    debt.seat("a").cash = 0;
    check(debt.place("a", 36).roll(1, 2), "a");
  });
});

describe("entrada não confiável", () => {
  it("valida forma, inteiros, intervalos e propriedades", () => {
    const bad: unknown[] = [
      null,
      [],
      "roll",
      { type: "x" },
      { type: "bid", price: -1, raise: 10 },
      { type: "bid", price: 0, raise: 20 },
      { type: "bid", price: 0.5, raise: 10 },
      { type: "build", property: 0, level: 0 },
      { type: "build", property: 1, level: 6 },
      { type: "mortgage", property: "1" },
      { type: "set_options", options: { minutes: 45 } },
      { type: "set_options", options: { startCash: 1234 } },
      { type: "set_options", options: { foo: true } },
      { type: "set_options", options: null },
      { type: "propose", toId: "b", give: goods(-1), want: goods() },
      { type: "propose", toId: "b", give: goods(0, Array(29).fill(1)), want: goods() },
      { type: "propose", toId: "b", give: goods(0, [2]), want: goods() },
      { type: "propose", toId: 3, give: goods(), want: goods() },
      { type: "answer", tradeId: 1, accept: "yes" },
    ];
    for (const raw of bad) expect(parseInput(raw)).toBeNull();
    expect(parseInput({ type: "roll", extra: 1 })).toEqual({ type: "roll" });
    expect(parseInput({ type: "set_options", options: { minutes: null, pot: true } })).toEqual({
      type: "set_options",
      options: { minutes: null, pot: true },
    });
  });
});
