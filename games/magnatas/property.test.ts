import { describe, expect, it } from "vitest";
import { blockedReason, rentFor } from "./property";
import { Table } from "./test-helpers";

const table = () => new Table().start();

describe("critério 4: aluguel", () => {
  it("cada nível é o percentual do preço", () => {
    const t = table().give("b", 19);
    const rent = () => rentFor(t.state, 19, null);
    expect(rent()).toBe(20);
    t.give("b", 16, 18);
    expect(rent()).toBe(40);
    [100, 300, 600, 800, 1000].forEach((value, i) => {
      t.holding(19).level = i + 1;
      expect(rent()).toBe(value);
    });
  });

  it("hipotecada não cobra; o resto do grupo completo continua com 20%", () => {
    const t = table().give("b", 16, 18, 19);
    t.holding(16).mortgaged = true;
    expect(rentFor(t.state, 16, null)).toBe(0);
    expect(rentFor(t.state, 19, null)).toBe(40);
    t.place("a", 13).roll(1, 2);
    expect(t.seat("a").cash).toBe(1500);
    expect(t.state.phase).toBe("free");
  });

  it("terminais dobram e hipotecados contam", () => {
    const t = table();
    [25, 50, 100, 200].forEach((value, i) => {
      t.give("b", [5, 15, 25, 35][i] ?? 5);
      expect(rentFor(t.state, 5, null)).toBe(value);
    });
    t.holding(15).mortgaged = true;
    expect(rentFor(t.state, 5, null)).toBe(200);
    expect(rentFor(t.state, 15, null)).toBe(0);
  });

  it("serviços cobram 4x ou 10x os dados", () => {
    const t = table().give("b", 12);
    expect(rentFor(t.state, 12, [3, 4])).toBe(28);
    t.give("b", 27);
    expect(rentFor(t.state, 12, [3, 4])).toBe(70);
    t.place("a", 9).roll(1, 2);
    expect(t.seat("a").cash).toBe(1470);
    expect(t.seat("b").cash).toBe(1530);
  });

  it("o dono não paga a si mesmo, e a TV mostra o aluguel atual", () => {
    const t = table().give("a", 3).roll(1, 2);
    expect(t.seat("a").cash).toBe(1500);
    expect(t.host().properties.find((p) => p.id === 3)?.rent).toBe(8);
    expect(t.host().properties.find((p) => p.id === 1)?.rent).toBeNull();
  });
});

describe("critérios 5 e 6: construir, vender, hipotecar", () => {
  it("construção e venda não uniformes são recusadas", () => {
    const t = table().give("a", 6, 7, 9);
    t.do("a", { type: "build", property: 6, level: 0 });
    expect(t.refuse("a", { type: "build", property: 6, level: 1 })).toBe(
      "Construa primeiro em Rua do Coreto",
    );
    t.do("a", { type: "build", property: 7, level: 0 }).do("a", {
      type: "build",
      property: 9,
      level: 0,
    });
    t.do("a", { type: "build", property: 6, level: 1 });
    expect(t.refuse("a", { type: "sell", property: 7, level: 1 })).toBe(
      "Venda primeiro em Rua das Pipas",
    );
    t.do("a", { type: "sell", property: 6, level: 2 });
    expect(t.seat("a").cash).toBe(1500 - 200 + 25);
  });

  it("vai até o hotel e não passa", () => {
    const t = table().give("a", 1, 3);
    for (let level = 0; level < 5; level++) {
      t.do("a", { type: "build", property: 1, level }).do("a", {
        type: "build",
        property: 3,
        level,
      });
    }
    expect(t.refuse("a", { type: "build", property: 1, level: 5 })).toBe("Já tem um hotel");
    expect(t.seat("a").cash).toBe(1000);
  });

  it("não hipoteca terreno de grupo com construções", () => {
    const t = table().give("a", 1, 3);
    t.do("a", { type: "build", property: 1, level: 0 });
    expect(t.refuse("a", { type: "mortgage", property: 3 })).toBe(
      "Venda as construções do grupo antes",
    );
  });

  it("explica por que um botão está bloqueado", () => {
    const t = table().give("a", 1, 5).give("b", 6);
    expect(blockedReason(t.state, "a", "build", 1)).toBe("Falta completar o grupo");
    expect(blockedReason(t.state, "a", "build", 5)).toBe(
      "Terminais e serviços não recebem construções",
    );
    expect(blockedReason(t.state, "b", "mortgage", 6)).toBe("Só no seu turno");
    expect(t.view("b").blocked[6]?.mortgage).toBe("Só no seu turno");
    t.give("a", 3);
    t.holding(3).mortgaged = true;
    expect(blockedReason(t.state, "a", "build", 1)).toBe("Quite as hipotecas do grupo antes");
    t.seat("a").cash = 0;
    expect(blockedReason(t.state, "a", "redeem", 3)).toBe("Faltam $44");
    expect(blockedReason(t.state, "a", "mortgage", 3)).toBe("Já está hipotecada");
  });

  it("quitar custa a hipoteca mais 10% arredondado para cima", () => {
    const t = table().give("a", 12);
    t.do("a", { type: "mortgage", property: 12 });
    expect(t.seat("a").cash).toBe(1575);
    t.do("a", { type: "redeem", property: 12 });
    expect(t.seat("a").cash).toBe(1575 - 83);
  });

  it("antes de decidir a compra dá para hipotecar, mas não construir", () => {
    const t = table().give("a", 6, 7, 9).roll(1, 2);
    expect(t.state.phase).toBe("buy");
    t.refuse("a", { type: "build", property: 6, level: 0 });
    t.do("a", { type: "mortgage", property: 6 });
    expect(t.state.phase).toBe("buy");
    t.seat("a").cash = 50;
    expect(t.refuse("a", { type: "buy" })).toBe("Faltam $30");
  });
});
