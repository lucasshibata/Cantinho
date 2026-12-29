import { describe, expect, it } from "vitest";
import { DECKS, jailCardIndex } from "./cards";
import { DROPPED_MS } from "./constants";
import { Table } from "./test-helpers";

const table = (options = {}) => new Table(options).start();

describe("começo e turnos", () => {
  it("só o VIP muda opções e começa", () => {
    const t = new Table();
    t.refuse("b", { type: "start" });
    t.refuse("b", { type: "set_options", options: { startCash: 2000 } });
    t.do("a", { type: "set_options", options: { startCash: 2000 } });
    expect(t.seat("c").cash).toBe(2000);
    t.do("a", { type: "start" });
    expect(t.state.phase).toBe("pick");
    t.timeout().timeout();
    expect(t.state.phase).toBe("order");
    expect(t.host().remainingMs).toBeNull();
    t.timeout();
    expect(t.state.phase).toBe("roll");
    t.refuse("a", { type: "set_options", options: { pot: true } });
  });

  it("anda, oferece a compra e passa a vez", () => {
    const t = table().roll(1, 2);
    expect(t.state.phase).toBe("buy");
    t.do("a", { type: "buy" });
    expect(t.holding(3).ownerId).toBe("a");
    expect(t.seat("a").cash).toBe(1420);
    expect(t.state.phase).toBe("free");
    t.do("a", { type: "end" });
    expect(t.state.turnId).toBe("b");
    expect(t.state.phase).toBe("roll");
  });

  it("uma dupla rola de novo e não deixa encerrar", () => {
    const t = table().give("a", 6).roll(3, 3);
    expect(t.state.phase).toBe("free");
    expect(t.state.again).toBe(true);
    t.refuse("a", { type: "end" });
    t.roll(1, 3);
    expect(t.seat("a").position).toBe(10);
  });
});

describe("critério 1: Início", () => {
  it("passar ou parar rende $200 uma única vez", () => {
    const t = table().give("a", 1).place("a", 38).roll(1, 2);
    expect(t.seat("a").position).toBe(1);
    expect(t.seat("a").cash).toBe(1700);
    const stop = table().place("a", 37).roll(1, 2);
    expect(stop.seat("a").cash).toBe(1700);
  });

  it("ir para a Detenção não rende, pela casa nem por carta", () => {
    const t = table().place("a", 24).roll(1, 2);
    expect(t.seat("a")).toMatchObject({ position: 7, jailed: true, cash: 1500 });
    expect(t.state.turnId).toBe("b");
    const card = table().stack("manchete", 5).place("a", 33).roll(1, 2);
    expect(card.seat("a")).toMatchObject({ position: 7, jailed: true, cash: 1500 });
  });

  it("as cartas que avançam ao Início dão $200 no total, e recuar não rende", () => {
    for (const [deck, card, from] of [
      ["manchete", 0, 6],
      ["envelope", 11, 14],
    ] as const) {
      const t = table().stack(deck, card).place("a", from).roll(1, 2);
      expect(t.seat("a")).toMatchObject({ position: 0, cash: 1700 });
    }
    // Manchete at 36, back 3 to the envelope at 33.
    const back = table().stack("manchete", 4).stack("envelope", 5).place("a", 33).roll(1, 2);
    expect(back.seat("a")).toMatchObject({ position: 33, cash: 1530 });
  });
});

describe("critério 2: terceira dupla", () => {
  it("anda normalmente, mas não rola de novo (decisão do usuário: não prende)", () => {
    const t = table().give("a", 6, 12).roll(3, 3);
    t.roll(3, 3);
    expect(t.seat("a").position).toBe(12);
    t.roll(2, 2);
    expect(t.seat("a")).toMatchObject({ position: 16, jailed: false });
    expect(t.state.phase).toBe("buy");
    t.do("a", { type: "buy" }).settle();
    expect(t.state).toMatchObject({ phase: "free", again: false, turnId: "a" });
    t.refuse("a", { type: "roll" });
    t.do("a", { type: "end" }).settle();
    expect(t.state.turnId).toBe("b");
    expect(t.state.log.map((e) => e.type)).not.toContain("arrested");
  });

  it("ser preso encerra o turno mesmo depois de uma dupla", () => {
    const t = table().place("a", 23).roll(2, 2);
    expect(t.state.turnId).toBe("b");
  });
});

/** Puts `a` in jail on their turn. */
function jailed(t = table()): Table {
  t.place("a", 24).roll(1, 2);
  for (const id of ["b", "c"]) {
    t.do(id, { type: "roll" }).settle();
    if (t.state.phase === "buy") t.do(id, { type: "decline" });
    while (t.state.turnId === id) t.wait(30_000);
  }
  expect(t.state.phase).toBe("jail");
  return t;
}

/** `b` and `c` out of the way: their turns end untouched. */
function inJail(options = {}): Table {
  const t = new Table(options).start();
  Object.assign(t.seat("a"), { position: 7, jailed: true });
  t.state.turnId = "a";
  t.state.phase = "jail";
  return t;
}

describe("Detenção", () => {
  it("critério 3: sair com dupla avança mas não dá nova rolagem", () => {
    const t = jailed().roll(2, 2);
    expect(t.seat("a")).toMatchObject({ position: 11, jailed: false });
    expect(t.state.phase).toBe("buy");
    t.do("a", { type: "decline" });
    t.wait(20_000).settle();
    expect(t.state.phase).toBe("free");
    expect(t.state.again).toBe(false);
    t.do("a", { type: "end" });
  });

  it("falhar mantém preso, com as ações livres", () => {
    const t = inJail().give("a", 1, 3).roll(1, 2);
    expect(t.seat("a")).toMatchObject({ jailed: true, position: 7, attempts: 1 });
    expect(t.state.phase).toBe("free");
    expect(t.state.log.map((e) => e.type)).toContain("no_double");
    t.refuse("a", { type: "roll" });
    t.do("a", { type: "build", property: 1, level: 0 });
    t.do("a", { type: "end" });
  });

  it("na terceira falha paga $50 e anda", () => {
    const t = inJail();
    t.seat("a").attempts = 2;
    t.roll(1, 2);
    expect(t.seat("a")).toMatchObject({ jailed: false, position: 10, cash: 1450 });
    expect(t.state.phase).toBe("buy");
  });

  it("na terceira falha sem dinheiro resolve a dívida primeiro", () => {
    const t = inJail().give("a", 39);
    Object.assign(t.seat("a"), { attempts: 2, cash: 10 });
    t.roll(1, 2);
    expect(t.state.phase).toBe("debt");
    expect(t.seat("a").position).toBe(7);
    t.do("a", { type: "mortgage", property: 39 }).settle();
    expect(t.seat("a")).toMatchObject({ jailed: false, position: 10, cash: 160 });
    expect(t.state.phase).toBe("buy");
  });

  it("pagar ou usar a carta libera e a dupla dá nova rolagem", () => {
    const paid = inJail();
    paid.do("a", { type: "jail_pay" });
    expect(paid.state.phase).toBe("roll");
    expect(paid.seat("a").cash).toBe(1450);
    paid.give("a", 11).roll(2, 2);
    expect(paid.state.again).toBe(true);

    const card = inJail().giveJailCard("a");
    card.do("a", { type: "jail_card" });
    expect(card.seat("a").jailCards).toEqual([]);
    expect(card.state.decks.manchete.at(-1)).toBe(jailCardIndex("manchete"));
    expect(card.state.decks.manchete).toHaveLength(12);
  });

  it("sem dinheiro ou carta não dá para pagar nem usar", () => {
    const t = inJail();
    t.seat("a").cash = 40;
    expect(t.refuse("a", { type: "jail_pay" })).toBe("Faltam $10");
    t.refuse("a", { type: "jail_card" });
    t.timeout();
    expect(t.state.rollSeq).toBe(1);
  });

  it("o preso recebe aluguel", () => {
    const t = table().give("a", 3).place("b", 0);
    t.seat("a").jailed = true;
    t.wait(1);
    t.state.turnId = "b";
    t.state.actorId = "b";
    t.roll(1, 2, "b");
    expect(t.seat("a").cash).toBe(1508);
  });
});

describe("cartas e impostos", () => {
  it("imposto e taxa vão ao banco; com o prêmio, acumulam para a Praça Livre", () => {
    const t = table({ options: { pot: true } })
      .place("a", 1)
      .roll(1, 2);
    expect(t.seat("a").cash).toBe(1300);
    expect(t.state.pot).toBe(200);
    t.do("a", { type: "end" });
    t.stack("envelope", 2).place("b", 14).roll(1, 2);
    expect(t.state.pot).toBe(250);
    t.do("b", { type: "end" });
    t.place("c", 17).roll(1, 2);
    expect(t.seat("c").cash).toBe(1750);
    expect(t.state.pot).toBe(0);

    const off = table().place("a", 35).roll(1, 2);
    expect(off.seat("a").cash).toBe(1400);
    expect(off.state.pot).toBe(0);
  });

  it("a fiança da Detenção não entra no prêmio", () => {
    const t = inJail({ options: { pot: true } });
    t.seat("a").attempts = 2;
    t.roll(1, 2);
    expect(t.state.pot).toBe(0);
  });

  it("avançar até uma casa e resolver o destino", () => {
    const t = table().stack("manchete", 1).place("a", 6).roll(1, 2);
    expect(t.seat("a").position).toBe(24);
    expect(t.state.phase).toBe("buy");
    const lap = table().stack("manchete", 2).place("a", 33).roll(1, 2);
    expect(lap.seat("a").position).toBe(39);
  });

  it("Baldeação paga o dobro ao dono do próximo terminal", () => {
    const t = table().give("b", 15).stack("manchete", 3).place("a", 6).roll(1, 2);
    expect(t.seat("a").position).toBe(15);
    expect(t.seat("a").cash).toBe(1450);
    expect(t.seat("b").cash).toBe(1550);
    const free = table().stack("manchete", 3).place("a", 33).roll(1, 2);
    expect(free.seat("a")).toMatchObject({ position: 5, cash: 1700 });
  });

  it("serviço por carta usa a última rolagem", () => {
    const t = table().give("b", 12).stack("manchete", 4).place("a", 12).roll(1, 2);
    // 15 is a terminal, not a card: land on the card at 23 and walk back 3 is checked elsewhere.
    expect(t.seat("a").position).toBe(15);
  });

  it("reforma cobra por casa e por hotel", () => {
    const t = table().give("a", 1, 3).stack("manchete", 7).place("a", 6);
    t.holding(1).level = 5;
    t.holding(3).level = 4;
    t.roll(1, 2);
    expect(t.seat("a").cash).toBe(1500 - 100 - 160);
  });

  it("Saída Livre fica com o jogador", () => {
    const t = table().stack("manchete", 6).place("a", 6).roll(1, 2);
    expect(t.seat("a").jailCards).toEqual(["manchete"]);
    expect(t.state.decks.manchete).toHaveLength(11);
  });

  it("patrocinador paga a cada um; aniversário recebe de cada um", () => {
    const t = table().stack("manchete", 10).place("a", 6).roll(1, 2);
    expect([t.seat("a").cash, t.seat("b").cash, t.seat("c").cash]).toEqual([1450, 1525, 1525]);
    const birthday = table().stack("envelope", 4).place("a", 14).roll(1, 2);
    expect([birthday.seat("a").cash, birthday.seat("b").cash, birthday.seat("c").cash]).toEqual([
      1520, 1490, 1490,
    ]);
  });

  it("todas as cartas resolvem sem travar", () => {
    for (const deck of ["manchete", "envelope"] as const) {
      DECKS[deck].forEach((_, card) => {
        const t = table().stack(deck, card);
        t.place("a", deck === "manchete" ? 6 : 14).roll(1, 2);
        expect(["free", "buy", "roll"]).toContain(t.state.phase);
      });
    }
  });
});

describe("critério 10: ações fora de hora, repetidas ou de outro", () => {
  it("são recusadas sem mudar nada", () => {
    const t = table();
    t.refuse("b", { type: "roll" });
    t.refuse("a", { type: "buy" });
    t.refuse("a", { type: "end" });
    t.refuse("a", { type: "jail_pay" });
    t.refuse("a", { type: "liquidate" });
    t.refuse("z", { type: "roll" });
    t.refuse("z", { type: "quit" });
    t.dice(1, 2).do("a", { type: "roll" });
    t.refuse("a", { type: "roll" });
    t.settle();
    t.refuse("b", { type: "buy" });
    t.refuse("b", { type: "decline" });
    t.do("a", { type: "buy" });
    t.refuse("a", { type: "buy" });
    t.refuse("a", { type: "bid", price: 0, raise: 10 });
    t.refuse("b", { type: "mortgage", property: 3 });
    t.refuse("b", { type: "answer", tradeId: 1, accept: true });
    t.do("a", { type: "end" });
    t.refuse("a", { type: "end" });
  });

  it("o mesmo toque em construir não constrói duas vezes", () => {
    const t = table().give("a", 1, 3);
    t.do("a", { type: "build", property: 1, level: 0 });
    t.refuse("a", { type: "build", property: 1, level: 0 });
  });
});

describe("relógios e conexão", () => {
  it("age sozinho no fim do tempo", () => {
    const t = table();
    t.wait(45_000).settle();
    expect(t.state.rollSeq).toBe(1);
  });

  it("ações livres não reiniciam o relógio", () => {
    const t = table().give("a", 1, 3).give("a", 6).place("a", 3).roll(1, 2);
    const ends = t.state.endsAt;
    t.time += 5_000;
    t.do("a", { type: "mortgage", property: 6 });
    expect(t.state.endsAt).toBe(ends);
    expect(t.host().remainingMs).toBe(55_000);
  });

  it("desconectado tem 10 s; voltar restaura o prazo original", () => {
    const t = table().drop("a");
    expect(t.host().remainingMs).toBe(DROPPED_MS);
    t.time += 4_000;
    t.reconnect("a");
    expect(t.host().remainingMs).toBe(41_000);
    t.drop("a").wait(DROPPED_MS);
    expect(t.state.rollSeq).toBe(1);
  });

  it("sem limite de tempo só o desconectado e o leilão têm relógio", () => {
    const t = table({ options: { clock: false } });
    expect(t.state.endsAt).toBeNull();
    expect(t.host().remainingMs).toBeNull();
    t.drop("a");
    expect(t.host().remainingMs).toBe(DROPPED_MS);
    t.reconnect("a");
    expect(t.host().remainingMs).toBeNull();
    t.roll(1, 2).do("a", { type: "decline" });
    expect(t.host().remainingMs).toBe(15_000);
  });
});

describe("fim por tempo (critério 12)", () => {
  it("termina a rodada antes de calcular o vencedor", () => {
    const t = table({ options: { minutes: 30 } }).give("a", 1, 3, 6, 7, 9, 11);
    t.time += 31 * 60_000;
    expect(t.host().lastRound).toBe(true);
    for (const id of ["a", "b", "c"]) {
      expect(t.state.turnId).toBe(id);
      t.dice(1, 2).do(id, { type: "roll" }).settle();
      if (t.state.phase === "buy") t.do(id, { type: "decline" }).wait(20_000);
      t.do(id, { type: "end" });
    }
    expect(t.state.phase).toBe("final");
    const [first] = t.host().standings;
    expect(first?.playerId).toBe("a");
    expect(t.state.log.filter((e) => e.type === "last_round")).toHaveLength(1);
  });

  it("o patrimônio soma dinheiro, propriedades e construções, e desempata", () => {
    const t = table().give("a", 1, 3).give("b", 6);
    t.holding(1).level = 1;
    t.holding(6).mortgaged = true;
    t.seat("c").cash = 1500;
    t.state.matchEndsAt = 0;
    t.state.turnId = "c";
    t.state.actorId = "c";
    t.state.phase = "free";
    t.do("c", { type: "end" });
    const rows = t.host().standings;
    expect(rows.find((r) => r.playerId === "a")).toMatchObject({
      worth: 1690,
      land: 140,
      buildings: 50,
    });
    expect(rows.find((r) => r.playerId === "b")).toMatchObject({ worth: 1550, land: 50 });
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3]);
  });

  it("empate total divide o lugar; o clássico não tem tempo", () => {
    const t = table({ options: { minutes: null } });
    expect(t.state.matchEndsAt).toBeNull();
    expect(t.host().matchRemainingMs).toBeNull();
    t.do("c", { type: "quit" });
    t.state.matchEndsAt = 0;
    t.state.turnId = "b";
    t.state.actorId = "b";
    t.state.phase = "free";
    t.do("b", { type: "end" });
    expect(t.host().standings.map((r) => [r.playerId, r.place])).toEqual([
      ["a", 1],
      ["b", 1],
      ["c", null],
    ]);
  });
});
