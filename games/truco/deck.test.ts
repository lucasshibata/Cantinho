import { describe, expect, it } from "vitest";
import { buildDeck, manilhaLevel, manilhaRank, strength } from "./deck";
import { card, cards } from "./test-helpers";

const order = (ids: string[], variant: "paulista" | "mineiro", vira: string | null) => {
  const values = cards(...ids).map((c) => strength(c, variant, vira ? card(vira) : null));
  return values.every((v, i) => i === 0 || v > (values[i - 1] as number));
};

describe("baralho", () => {
  it("40 cartas, sem 8, 9, 10 e coringas", () => {
    const deck = buildDeck();
    expect(new Set(deck.map((c) => c.id)).size).toBe(40);
    expect(deck.some((c) => ["8", "9", "10"].includes(c.rank))).toBe(false);
  });

  it("força sem manilha: 4 5 6 7 Q J K A 2 3", () => {
    const ids = ["4", "5", "6", "7", "Q", "J", "K", "A", "2", "3"].map((r) => `${r}-hearts`);
    ids[3] = "7-clubs";
    expect(order(ids, "mineiro", null)).toBe(true);
  });

  it("paulista: a manilha é o valor seguinte à vira (depois do 3 vem o 4)", () => {
    expect(manilhaRank(card("3-clubs"))).toBe("4");
    expect(manilhaRank(card("7-hearts"))).toBe("Q");
    expect(manilhaRank(card("A-hearts"))).toBe("2");
    expect(manilhaLevel(card("4-diamonds"), "paulista", card("3-clubs"))).toBe(1);
    expect(manilhaLevel(card("4-clubs"), "paulista", card("3-clubs"))).toBe(4);
    expect(manilhaLevel(card("3-clubs"), "paulista", card("3-hearts"))).toBeNull();
    expect(
      order(["3-clubs", "Q-diamonds", "Q-spades", "Q-hearts", "Q-clubs"], "paulista", "7-clubs"),
    ).toBe(true);
  });

  it("mineiro: manilhas fixas, sem vira", () => {
    expect(
      order(["3-clubs", "7-diamonds", "A-spades", "7-hearts", "4-clubs"], "mineiro", null),
    ).toBe(true);
    expect(
      ["7-diamonds", "A-spades", "7-hearts", "4-clubs"].map((id) =>
        manilhaLevel(card(id), "mineiro", null),
      ),
    ).toEqual([1, 2, 3, 4]);
    expect(manilhaLevel(card("4-hearts"), "mineiro", null)).toBeNull();
    expect(strength(card("7-clubs"), "mineiro", null)).toBe(
      strength(card("7-spades"), "mineiro", null),
    );
  });
});
