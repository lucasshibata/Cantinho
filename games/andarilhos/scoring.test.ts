import { describe, expect, it } from "vitest";
import { AWARDS } from "./config";
import { awardResult, places, roomScores } from "./scoring";
import { createState, type Seat, type State } from "./state";

function state(n: number, patch: Partial<Seat>[] = []): State {
  const s = createState(["a", "b", "c", "d", "e"].slice(0, n), () => 0.5);
  patch.forEach((p, i) => Object.assign(s.seats[i] as Seat, p));
  return s;
}
const winners = (s: State, id: (typeof AWARDS)[number]) =>
  awardResult(s, id).winners.map((w) => [w.playerId, w.points]);

describe("prêmios finais", () => {
  it.each<[(typeof AWARDS)[number], Partial<Seat>]>([
    ["meals", { mealSpent: 4 }],
    ["springs", { springs: 4 }],
    ["encounters", { encounters: 4 }],
    ["souvenirs", { itemIds: ["dango", "mochi"] }],
  ])("%s: todos os empatados no máximo ganham", (id, most) => {
    const s = state(3, [most, {}, most]);
    expect(winners(s, id)).toEqual([["a", 3], ["c", 3]]);
    expect(awardResult(s, id).values).toHaveLength(3);
  });

  it("ninguém ganha quando o máximo é zero", () => {
    for (const id of AWARDS) expect(winners(state(3), id)).toEqual([]);
  });

  it.each(["bamboo", "mountain", "sea"] as const)("%s: só quem completou primeiro, se ainda estiver", (id) => {
    const s = state(2);
    s.firstToFinish[id] = "b";
    expect(winners(s, id)).toEqual([["b", 3]]);
    expect(awardResult(s, id).values).toBeNull();
    (s.seats[1] as Seat).removed = true;
    expect(winners(s, id)).toEqual([]);
  });

  it("santuário: empates dividem o lugar e o próximo é pulado", () => {
    const s = state(5, [{ offered: 9 }, { offered: 9 }, { offered: 5 }, { offered: 2 }, { offered: 0 }]);
    expect(winners(s, "temple")).toEqual([["a", 10], ["b", 10], ["c", 4], ["d", 2]]);
  });

  it("santuário: do quarto lugar em diante vale o último valor", () => {
    const s = state(5, [{ offered: 5 }, { offered: 4 }, { offered: 3 }, { offered: 2 }, { offered: 1 }]);
    expect(winners(s, "temple").map((w) => w[1])).toEqual([10, 7, 4, 2, 2]);
  });
});

describe("classificação", () => {
  it("desempata pelos prêmios e mantém o empate que sobrar", () => {
    const s = state(4, [
      { points: 20, awards: 1 },
      { points: 20, awards: 2 },
      { points: 20, awards: 1 },
      { points: 0 },
    ]);
    expect(Object.fromEntries(places(s))).toEqual({ b: 1, a: 2, c: 2, d: 4 });
    const scores = roomScores(s);
    expect(scores.b).toBeGreaterThan(scores.a as number);
    expect(scores.a).toBe(scores.c);
    expect(scores.d).toBeGreaterThan(0);
  });

  it("quem saiu fica de fora", () => {
    const s = state(2, [{ points: 5 }, { points: 9, removed: true }]);
    expect(Object.keys(roomScores(s))).toEqual(["a"]);
    expect(places(s).has("b")).toBe(false);
  });
});
