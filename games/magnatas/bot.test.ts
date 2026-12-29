import { describe, expect, it } from "vitest";
import { acceptsTrade, decideBot } from "./bot";
import { Table } from "./test-helpers";

const half = () => 0.5;
const table = () => new Table({ players: 3, bots: ["a", "b", "c"] }).start();
const inputOf = (t: Table, id: string) => decideBot(t.state, id, half)?.input;

describe("bot", () => {
  it("compra guardando uma reserva, menos quando completa o grupo", () => {
    const t = table().roll(1, 2);
    expect(inputOf(t, "a")).toEqual({ type: "buy" });
    t.seat("a").cash = 150;
    expect(inputOf(t, "a")).toEqual({ type: "decline" });
    t.give("a", 1);
    expect(inputOf(t, "a")).toEqual({ type: "buy" });
  });

  it("dá lances até um limite próprio e não cobre o próprio", () => {
    const t = table().roll(1, 2).do("a", { type: "decline" });
    const first = decideBot(t.state, "b", half)?.input;
    expect(first).toMatchObject({ type: "bid", price: 0 });
    t.do("b", { type: "bid", price: 0, raise: 10 });
    expect(inputOf(t, "b")).toBeUndefined();
    t.state.auction = { property: 3, price: 500, leaderId: "b", declinedBy: null };
    expect(inputOf(t, "c")).toBeUndefined();
  });

  it("constrói por igual e encerra quando não há mais o que fazer", () => {
    const t = table().give("a", 6, 7, 9).roll(1, 2);
    t.do("a", { type: "decline" });
    t.state.options.auction = false;
    while (t.state.phase !== "free") t.timeout();
    expect(inputOf(t, "a")).toMatchObject({ type: "build" });
    t.seat("a").cash = 100;
    expect(inputOf(t, "a")).toEqual({ type: "end" });
  });

  it("na Detenção sai cedo e fica quando o tabuleiro está perigoso", () => {
    const t = table().giveJailCard("a");
    Object.assign(t.seat("a"), { jailed: true, position: 10 });
    t.state.phase = "jail";
    expect(inputOf(t, "a")).toEqual({ type: "jail_card" });
    for (const id of Object.keys(t.state.holdings).map(Number)) t.holding(id).ownerId = "b";
    t.holding(39).level = 5;
    expect(inputOf(t, "a")).toEqual({ type: "roll" });
  });

  it("aceita uma boa troca e recusa uma ruim", () => {
    const t = table().give("a", 1).give("b", 3);
    const offer = { id: 1, proposerId: "a", responderId: "b" };
    const nothing = { cash: 0, properties: [], jailCards: 0 };
    expect(
      acceptsTrade(t.state, {
        ...offer,
        give: { ...nothing, cash: 500 },
        want: { ...nothing, properties: [3] },
      }),
    ).toBe(true);
    expect(
      acceptsTrade(t.state, {
        ...offer,
        give: { ...nothing, cash: 10 },
        want: { ...nothing, properties: [3] },
      }),
    ).toBe(false);
  });
});
