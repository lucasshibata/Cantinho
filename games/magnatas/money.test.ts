/** Debts, bankruptcy and giving up. */
import { describe, expect, it } from "vitest";
import { AUCTION_MS, DEBT_MS } from "./constants";
import { maxRaise } from "./property";
import { checkInvariants, Table } from "./test-helpers";

const table = (options = {}) => new Table(options).start();

/** `a` lands on `b`'s Torre do Horizonte with a hotel (rent $2000). */
function bigRent(setup: (t: Table) => void): Table {
  const t = table().give("b", 37, 39);
  t.holding(37).level = 5;
  t.holding(39).level = 5;
  setup(t);
  return t.place("a", 36).roll(1, 2);
}

/** Lets every pending auction end without bids. */
function skipAuctions(t: Table): Table {
  while (t.state.phase === "auction" || t.state.phase === "show") t.timeout();
  return t;
}

describe("critério 9: dívidas", () => {
  it("dívida quitável não causa falência e paga sozinha quando dá", () => {
    const t = table().give("b", 39).give("a", 21, 22);
    t.seat("a").cash = 10;
    t.place("a", 36).roll(1, 2);
    expect(t.state.phase).toBe("debt");
    expect(t.host().debt).toMatchObject({
      total: 40,
      missing: 30,
      debtorId: "a",
      creditorIds: ["b"],
    });
    expect(t.view("a").maxRaise).toBe(220);
    t.refuse("a", { type: "redeem", property: 21 });
    t.refuse("a", { type: "end" });
    t.refuse("b", { type: "liquidate" });
    t.do("a", { type: "mortgage", property: 21 });
    expect(t.state.phase).toBe("free");
    expect(t.seat("a").cash).toBe(80);
    expect(t.seat("b").cash).toBe(1540);
  });

  it("vender uma parte mantém o relógio", () => {
    const t = table().give("b", 39).give("a", 1, 21);
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    const ends = t.state.endsAt;
    t.time += 3_000;
    t.do("a", { type: "mortgage", property: 1 });
    expect(t.state.phase).toBe("debt");
    expect(t.state.endsAt).toBe(ends);
  });

  it("mostra o máximo que dá para levantar, com o relógio de 90 s", () => {
    const t = table().give("b", 37, 39).give("a", 1, 3, 5, 21);
    t.holding(1).level = 1;
    t.holding(3).level = 1;
    Object.assign(t.seat("a"), { cash: 0 });
    t.holding(37).level = 2;
    t.holding(39).level = 2;
    // Rent of Torre do Horizonte with 2 houses: $600.
    t.place("a", 36).roll(1, 2);
    expect(t.state.phase).toBe("debt");
    expect(maxRaise(t.state, "a")).toBe(100 + 110 + 30 + 40 + 50);
    expect(t.state.limitMs).toBe(DEBT_MS);
  });

  it("liquida primeiro hipotecas livres e só depois as construções", () => {
    const t = table().give("b", 39).give("a", 1, 3, 5, 21);
    t.holding(1).level = 1;
    t.holding(3).level = 1;
    t.holding(39).level = 1;
    t.give("b", 37);
    t.holding(37).level = 1;
    // Rent: 50% of 400 = $200.
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    t.timeout();
    // Rua do Teatro (110) and Terminal Norte (100) are enough: the houses stay.
    expect([t.holding(5).mortgaged, t.holding(21).mortgaged]).toEqual([true, true]);
    expect([t.holding(1).level, t.holding(3).level]).toEqual([1, 1]);
    expect(t.seat("a").cash).toBe(10);
    expect(t.state.phase).toBe("free");
  });

  it("vende construções e depois hipoteca o que ficou livre", () => {
    const t = table().give("b", 37, 39).give("a", 1, 3);
    t.holding(1).level = 1;
    t.holding(3).level = 1;
    t.seat("a").cash = 0;
    // Complete group without houses: $80. The two houses give only $50.
    t.place("a", 36).roll(1, 2);
    t.do("a", { type: "liquidate" });
    expect([t.holding(1).level, t.holding(3).level]).toEqual([0, 0]);
    expect([t.holding(1).mortgaged, t.holding(3).mortgaged]).toEqual([true, false]);
    expect(t.seat("a").cash).toBe(0);
    expect(t.seat("a").out).toBeNull();
  });

  it("dívida impossível com outro jogador: o credor leva tudo", () => {
    const t = bigRent((x) => {
      x.give("a", 1, 3, 5).giveJailCard("a");
      x.holding(1).level = 1;
      x.holding(3).level = 1;
      x.holding(5).mortgaged = true;
      x.seat("a").cash = 100;
      x.state.proposals = 3;
    });
    // The turn player can still trade (it has a jail card), but the proposals are over.
    expect(t.seat("a")).toMatchObject({ out: "bankrupt", cash: 0, jailCards: [] });
    expect(t.seat("b").cash).toBe(1500 + 100 + 50);
    expect(t.seat("b").jailCards).toEqual(["manchete"]);
    expect([1, 3, 5].map((id) => t.holding(id).ownerId)).toEqual(["b", "b", "b"]);
    expect(t.holding(5).mortgaged).toBe(true);
    expect(t.holding(1).level).toBe(0);
    expect(t.state.turnId).toBe("b");
    checkInvariants(t.state);
  });

  it("quem ainda pode negociar espera na dívida e vai à falência no fim do tempo", () => {
    const t = bigRent((x) => x.give("a", 1));
    expect(t.state.phase).toBe("debt");
    t.timeout();
    expect(t.seat("a").out).toBe("bankrupt");
  });

  it("com o banco: bens voltam e as propriedades vão a leilão sem hipoteca", () => {
    const t = table({ options: { auction: false } })
      .give("a", 1, 5)
      .giveJailCard("a", "envelope");
    t.holding(5).mortgaged = true;
    t.seat("a").cash = 10;
    t.state.proposals = 3;
    t.place("a", 35).roll(1, 2);
    expect(t.seat("a").out).toBe("bankrupt");
    expect(t.seat("a").jailCards).toEqual([]);
    expect(t.state.decks.envelope).toHaveLength(12);
    expect(t.state.phase).toBe("auction");
    expect(t.state.auction?.property).toBe(1);
    expect(t.holding(5)).toEqual({ ownerId: null, level: 0, mortgaged: false });
    t.do("b", { type: "bid", price: 0, raise: 10 }).wait(AUCTION_MS).settle();
    expect(t.holding(1).ownerId).toBe("b");
    expect(t.state.auction?.property).toBe(5);
    skipAuctions(t);
    expect(t.state.turnId).toBe("b");
    expect(t.state.phase).toBe("roll");
  });

  it("patrocinador sem dinheiro: divide entre os credores, arredondado para baixo", () => {
    const t = table().stack("manchete", 10);
    t.seat("a").cash = 35;
    t.place("a", 6).roll(1, 2);
    expect(t.seat("a").out).toBe("bankrupt");
    expect([t.seat("b").cash, t.seat("c").cash]).toEqual([1517, 1517]);
  });

  it("no aniversário cada pagador é tratado em separado, na ordem dos turnos", () => {
    const t = table().stack("envelope", 4).give("b", 1).give("c", 3);
    t.seat("b").cash = 0;
    t.seat("c").cash = 5;
    t.place("a", 14).roll(1, 2);
    expect(t.state.phase).toBe("debt");
    expect(t.state.actorId).toBe("b");
    expect(t.view("b").proposeBlocked).toBe("Só no seu turno");
    t.do("b", { type: "mortgage", property: 1 });
    expect(t.state.actorId).toBe("c");
    t.do("c", { type: "mortgage", property: 3 });
    expect(t.seat("a").cash).toBe(1520);
    expect(t.state.turnId).toBe("a");
    expect(t.state.phase).toBe("free");
  });

  it("devedor desconectado é liquidado em 10 s", () => {
    const t = table().give("b", 39).give("a", 21);
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    t.drop("a").wait(10_000);
    expect(t.holding(21).mortgaged).toBe(true);
    expect(t.state.phase).toBe("free");
  });

  it("sobrando um, a partida acaba na hora", () => {
    const t = bigRent((x) => {
      x.do("c", { type: "quit" });
      skipAuctions(x);
      x.seat("a").cash = 0;
    });
    expect(t.state.phase).toBe("final");
    expect(t.host().standings.map((r) => [r.playerId, r.place])).toEqual([
      ["b", 1],
      ["a", 2],
      ["c", null],
    ]);
  });
});

describe("desistir em cada fase", () => {
  const quit = (t: Table, id: string) => {
    t.do(id, { type: "quit" });
    checkInvariants(t.state);
    return t;
  };

  it("na vez de rolar: a vez passa", () => {
    const t = quit(table(), "a");
    expect(t.state.turnId).toBe("b");
    expect(t.state.phase).toBe("roll");
    t.refuse("a", { type: "roll" });
    expect(t.view("a").spectator).toBe(true);
  });

  it("durante a animação dos dados", () => {
    const t = table().give("a", 1);
    t.dice(1, 2).do("a", { type: "roll" });
    quit(t, "a");
    expect(t.state.phase).toBe("show");
    t.settle();
    expect(t.state.phase).toBe("auction");
    skipAuctions(t);
    expect(t.state.turnId).toBe("b");
    expect(t.state.log.filter((e) => e.type === "bought")).toHaveLength(0);
  });

  it("decidindo a compra: a propriedade fica no banco", () => {
    const t = quit(table().roll(1, 2), "a");
    expect(t.state.turnId).toBe("b");
    expect(t.holding(3).ownerId).toBeNull();
  });

  it("outro desistindo durante a decisão: leilões e depois o mesmo relógio", () => {
    const t = table().give("c", 1).roll(1, 2);
    t.time += 10_000;
    quit(t, "c");
    expect(t.state.phase).toBe("auction");
    skipAuctions(t);
    expect(t.state.phase).toBe("buy");
    expect(t.host().remainingMs).toBe(35_000);
  });

  it("liderando o leilão: o lance é anulado e o leilão recomeça", () => {
    const t = table().roll(1, 2).do("a", { type: "decline" });
    t.do("b", { type: "bid", price: 0, raise: 100 });
    t.time += 12_000;
    quit(t, "b");
    expect(t.state.auction).toMatchObject({ price: 0, leaderId: null });
    expect(t.host().remainingMs).toBe(AUCTION_MS);
    skipAuctions(t);
    expect(t.state.phase).toBe("free");
  });

  it("quem propôs ou quem responde uma troca: ela é cancelada", () => {
    const offer = {
      give: { cash: 10, properties: [], jailCards: 0 },
      want: { cash: 0, properties: [], jailCards: 0 },
    };
    const responder = table().do("a", { type: "propose", toId: "b", ...offer });
    quit(responder, "b");
    expect(responder.state.trade).toBeNull();
    expect(responder.state.phase).toBe("roll");

    const proposer = table().do("a", { type: "propose", toId: "b", ...offer });
    quit(proposer, "a");
    expect(proposer.state.turnId).toBe("b");
    expect(proposer.state.phase).toBe("roll");

    // With a counteroffer, the turn player is the one answering.
    const counter = table().do("a", { type: "propose", toId: "b", ...offer });
    counter.do("b", {
      type: "counter",
      tradeId: counter.state.trade?.id ?? 0,
      give: offer.want,
      want: offer.give,
    });
    quit(counter, "b");
    expect(counter.state.phase).toBe("roll");
    expect(counter.state.turnId).toBe("a");
  });

  it("devendo: a dívida some", () => {
    const t = table().give("b", 39).give("a", 21);
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    quit(t, "a");
    expect(t.state.debt).toBeNull();
    expect(t.seat("b").cash).toBe(1500);
    skipAuctions(t);
    expect(t.state.turnId).toBe("b");
  });

  it("sendo o credor: a dívida some e a vez continua", () => {
    const t = table().give("b", 39).give("a", 21);
    t.seat("a").cash = 0;
    t.place("a", 36).roll(1, 2);
    quit(t, "b");
    expect(t.state.debt).toBeNull();
    skipAuctions(t);
    expect(t.state.turnId).toBe("a");
    expect(t.state.phase).toBe("free");
  });

  it("credor do aniversário desistindo na vez dele, com outro devendo", () => {
    const t = table().stack("envelope", 4).give("b", 1);
    t.seat("b").cash = 0;
    t.place("a", 14).roll(1, 2);
    quit(t, "a");
    expect(t.state.debt).toBeNull();
    skipAuctions(t);
    expect(t.state.turnId).toBe("b");
    expect(t.state.phase).toBe("roll");
  });

  it("um dos credores do patrocinador desistindo abaixa a dívida", () => {
    const t = table().stack("manchete", 10).give("a", 1);
    t.seat("a").cash = 30;
    t.place("a", 6).roll(1, 2);
    expect(t.state.phase).toBe("debt");
    quit(t, "b");
    expect(t.seat("a").cash).toBe(5);
    expect(t.seat("c").cash).toBe(1525);
    expect(t.state.phase).toBe("free");
  });

  it("só bots restando, a partida acaba", () => {
    const t = new Table({ players: 3, bots: ["b", "c"] }).start();
    t.do("a", { type: "quit" });
    expect(t.state.phase).toBe("final");
  });
});
