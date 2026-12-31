import { describe, expect, it } from "vitest";
import { sweptBets } from "./host-motion";
import { gains, potName, showcase, winnerIds } from "./host-summary";
import type { HandResult, SeatView } from "./types";

const result: HandResult = {
  uncontested: false,
  awards: [
    {
      pot: 0,
      amount: 301,
      winners: [
        { playerId: "a", amount: 151 },
        { playerId: "b", amount: 150 },
      ],
    },
    { pot: 1, amount: 80, winners: [{ playerId: "b", amount: 80 }] },
  ],
  reveals: [
    {
      playerId: "a",
      cards: ["As", "2d"],
      handName: "Par de ases",
      best: ["As", "Ah", "Kc", "9d", "7s"],
    },
    {
      playerId: "b",
      cards: ["Ad", "3c"],
      handName: "Par de ases",
      best: ["Ad", "Ah", "Kc", "9d", "7s"],
    },
    {
      playerId: "c",
      cards: ["4d", "5c"],
      handName: "Carta alta, ás",
      best: ["Ah", "Kc", "9d", "7s", "5c"],
    },
  ],
  muckedIds: [],
  eliminated: [],
};

describe("poker TV summaries", () => {
  it("adds up what each player received", () => {
    expect([...gains(result)]).toEqual([
      ["a", 151],
      ["b", 230],
    ]);
    expect([...winnerIds(result)]).toEqual(["a", "b"]);
    expect([potName(0), potName(2)]).toEqual(["Pote principal", "Paralelo 2"]);
  });

  it("lights the cards of the winners of the main pot only", () => {
    const shown = showcase(result);
    expect(shown.playerIds).toEqual(["a", "b"]);
    expect(shown.cards.has("Ad")).toBe(true);
    expect(shown.cards.has("5c")).toBe(false);
    expect(showcase({ ...result, uncontested: true }).cards.size).toBe(0);
  });

  it("sends to the pot only the bets that left the table", () => {
    const seat = (n: number, bet: number) => ({ seat: n, bet }) as SeatView;
    const before = new Map([
      [0, 20],
      [1, 20],
      [2, 0],
    ]);
    expect(sweptBets(before, [seat(0, 0), seat(1, 40), seat(2, 0)])).toEqual([
      { seat: 0, amount: 20 },
    ]);
  });
});
