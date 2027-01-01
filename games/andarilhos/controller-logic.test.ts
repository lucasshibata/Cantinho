import { describe, expect, it } from "vitest";
import {
  attentionKey, awaitedIds, breakdown, collectionSets, leaderLabel, purchase, ranking, spaceHint, toggleItem,
} from "./controller-logic";
import { outcomeLines } from "./controller-outcome";
import type { Outcome, PlayerView, SeatInfo } from "./types";

const seat = (playerId: string, extra: Partial<SeatInfo> = {}): SeatInfo => ({
  playerId, travelerId: "cook", position: 0, slot: 0, coins: 5, points: 0, itemIds: [],
  parts: { bamboo: 0, mountain: 0, sea: 0 }, dishIds: [], mealSpent: 0, springs: 0, encounters: 0,
  offered: 0, awards: 0, removed: false, place: null, ...extra,
});

const view = (extra: Partial<PlayerView> = {}): PlayerView => ({
  phase: "move", stepSeq: 4, seats: [seat("a"), seat("b")], turnId: "a", doubles: false, walk: null,
  decision: null, outcome: null, award: null, absentId: null, leaderId: "a", canAutoPlay: true,
  spectator: false, isLeader: true, offers: [], moves: [], canDecide: false, ...extra,
});

const name = (id: string) => (id === "b" ? "Beto" : "Ana");

describe("coleção de lembranças", () => {
  it("vale 3 para uma categoria nova no primeiro conjunto", () => {
    expect(purchase(["dango"], ["tea-bowl"], [], null).values["tea-bowl"]).toBe(3);
  });

  it("começa um conjunto novo quando a categoria repete", () => {
    expect(purchase(["dango", "tea-bowl"], ["mochi"], [], null).values.mochi).toBe(1);
  });

  it("soma a escolha inteira e mostra quanto o resto somaria", () => {
    const deal = purchase([], ["dango", "tea-bowl", "mochi"], ["dango", "tea-bowl"], null);
    expect(deal.points).toBe(4);
    expect(deal.cost).toBe(3);
    expect(deal.values.mochi).toBe(1);
  });

  it("soma a habilidade do Colecionador", () => {
    const ability = { kind: "souvenir_points", amount: 1 } as const;
    expect(purchase([], ["dango"], ["dango"], ability).points).toBe(2);
  });

  it("não deixa passar das moedas e permite desmarcar", () => {
    expect(toggleItem(["tea-bowl"], "blue-plate", 4)).toEqual(["tea-bowl"]);
    expect(toggleItem(["tea-bowl"], "dango", 4)).toEqual(["tea-bowl", "dango"]);
    expect(toggleItem(["tea-bowl"], "tea-bowl", 0)).toEqual([]);
  });

  it("arruma em conjuntos com os pontos de cada um", () => {
    const sets = collectionSets(["dango", "mochi", "tea-bowl"]);
    expect(sets.map((s) => s.points)).toEqual([4, 1]);
    expect(sets[1]?.slots.find((s) => s.category === "sweets")?.item?.id).toBe("mochi");
  });
});

describe("dicas do caminho", () => {
  it("diz quanto vale a próxima parte da pintura, com a habilidade", () => {
    const painter = seat("a", { travelerId: "painter", parts: { bamboo: 1, mountain: 0, sea: 0 } });
    expect(spaceHint({ position: 3, kind: "bamboo" }, painter, [painter])).toBe("Parte 2 de 3 da pintura: vale 3 pontos");
  });

  it("avisa quando a pintura já está completa", () => {
    const done = seat("a", { parts: { bamboo: 3, mountain: 0, sea: 0 } });
    expect(spaceHint({ position: 3, kind: "bamboo" }, done, [done])).toBe("Sua pintura já está completa");
  });

  it("promete as moedas de chegar primeiro só se ninguém chegou", () => {
    const me = seat("a", { travelerId: "messenger" });
    const inn = { position: 13, kind: "inn" } as const;
    expect(spaceHint(inn, me, [me, seat("b")])).toContain("chegar primeiro");
    expect(spaceHint(inn, me, [me, seat("b", { position: 13 })])).not.toContain("chegar primeiro");
  });
});

describe("líder e turnos", () => {
  it("espera todos que faltam escolher", () => {
    const picking = view({ phase: "pick", seats: [seat("a"), seat("b", { travelerId: null })] });
    expect(awaitedIds(picking)).toEqual(["b"]);
    expect(leaderLabel(picking, "a", name)).toBe("Escolher por quem falta");
  });

  it("oferece jogar por outra pessoa ou por mim", () => {
    expect(leaderLabel(view({ turnId: "b" }), "a", name)).toBe("Jogar no lugar de Beto");
    expect(leaderLabel(view(), "a", name)).toBe("Jogar por mim");
    expect(leaderLabel(view({ isLeader: false }), "a", name)).toBeNull();
    expect(leaderLabel(view({ canAutoPlay: false }), "a", name)).toBeNull();
  });

  it("muda a chave de atenção só quando é a minha vez", () => {
    expect(attentionKey(view(), "a")).toBe("move:4");
    expect(attentionKey(view(), "b")).toBeNull();
    expect(attentionKey(view({ phase: "show" }), "a")).toBeNull();
  });
});

describe("fim de jogo", () => {
  it("ordena pela colocação e deixa quem saiu no fim", () => {
    const seats = [seat("a", { place: null }), seat("b", { place: 2 }), seat("c", { place: 1 })];
    expect(ranking(seats).map((s) => s.playerId)).toEqual(["c", "b", "a"]);
  });

  it("separa os pontos e junta o que não dá para saber", () => {
    const s = seat("a", { points: 20, itemIds: ["dango"], dishIds: ["soba"], parts: { bamboo: 2, mountain: 0, sea: 0 } });
    expect(breakdown(s)).toEqual([
      { label: "Lembranças", points: 1 },
      { label: "Pinturas", points: 3 },
      { label: "Refeições", points: 6 },
      { label: "Fontes, devoção e outros", points: 10 },
    ]);
  });

  it("não mostra conta que não fecha", () => {
    expect(breakdown(seat("a", { points: 2, dishIds: ["soba"] }))).toEqual([]);
  });
});

describe("relato da parada", () => {
  const outcome: Outcome = {
    seq: 1, playerId: "b", position: 3, kind: "encounter", coins: -2, points: 3, itemIds: [], dishId: null,
    encounterId: "old-swordsman", offered: 0, part: null, firstToFinish: false, ability: false,
  };

  it("conta o encontro para mim e resume o dos outros", () => {
    expect(outcomeLines(outcome, true, "Beto")[0]).toContain("história");
    expect(outcomeLines(outcome, false, "Beto")[0]).toBe("Beto encontrou: Espadachim grisalho.");
  });

  it("mostra moedas gastas e pontos ganhos", () => {
    expect(outcomeLines(outcome, false, "Beto")).toEqual(expect.arrayContaining(["-2 moedas", "+3 pontos"]));
  });
});
