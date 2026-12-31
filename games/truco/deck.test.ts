import { describe, expect, it } from "vitest";
import { buildDeck, manilhaLevel, manilhaRank, strength } from "./deck";
import { card, cards } from "./test-helpers";

const order = (ids: string[], variant: "paulista" | "mineiro", vira: string | null) => {
  const values = cards(...ids).map((c) => strength(c, { variant, deck: "full" }, vira ? card(vira) : null));
  return values.every((v, i) => i === 0 || v > (values[i - 1] as number));
};

const PAULISTA = { variant: "paulista", deck: "full" } as const;
const MINEIRO = { variant: "mineiro", deck: "full" } as const;

describe("baralho vazio", () => {
  const lows = (variant: "paulista" | "mineiro") =>
    buildDeck({ variant, deck: "short" }).filter((c) => ["4", "5", "6", "7"].includes(c.rank));

  it("mineiro: Q J K A 2 3 e as manilhas fixas, 27 cartas", () => {
    expect(buildDeck({ variant: "mineiro", deck: "short" })).toHaveLength(27);
    expect(lows("mineiro").map((c) => c.id).sort()).toEqual(["4-clubs", "7-diamonds", "7-hearts"]);
  });

  it("paulista: 24 cartas, e depois do 3 a manilha é a Q", () => {
    expect(buildDeck({ variant: "paulista", deck: "short" })).toHaveLength(24);
    expect(lows("paulista")).toEqual([]);
    expect(manilhaRank(card("3-clubs"), "short")).toBe("Q");
    expect(manilhaRank(card("Q-clubs"), "short")).toBe("J");
    expect(manilhaLevel(card("Q-clubs"), { ...PAULISTA, deck: "short" }, card("3-hearts"))).toBe(4);
  });
});

describe("baralho", () => {
  it("40 cartas, sem 8, 9, 10 e coringas", () => {
    const deck = buildDeck({ variant: "paulista", deck: "full" });
    expect(new Set(deck.map((c) => c.id)).size).toBe(40);
    expect(deck.some((c) => ["8", "9", "10"].includes(c.rank))).toBe(false);
  });

  it("força sem manilha: 4 5 6 7 Q J K A 2 3", () => {
    const ids = ["4", "5", "6", "7", "Q", "J", "K", "A", "2", "3"].map((r) => `${r}-hearts`);
    ids[3] = "7-clubs";
    expect(order(ids, "mineiro", null)).toBe(true);
  });

  it("paulista: a manilha é o valor seguinte à vira (depois do 3 vem o 4)", () => {
    expect(manilhaRank(card("3-clubs"), "full")).toBe("4");
    expect(manilhaRank(card("7-hearts"), "full")).toBe("Q");
    expect(manilhaRank(card("A-hearts"), "full")).toBe("2");
    expect(manilhaLevel(card("4-diamonds"), PAULISTA, card("3-clubs"))).toBe(1);
    expect(manilhaLevel(card("4-clubs"), PAULISTA, card("3-clubs"))).toBe(4);
    expect(manilhaLevel(card("3-clubs"), PAULISTA, card("3-hearts"))).toBeNull();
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
        manilhaLevel(card(id), MINEIRO, null),
      ),
    ).toEqual([1, 2, 3, 4]);
    expect(manilhaLevel(card("4-hearts"), MINEIRO, null)).toBeNull();
    expect(strength(card("7-clubs"), MINEIRO, null)).toBe(
      strength(card("7-spades"), MINEIRO, null),
    );
  });
});
