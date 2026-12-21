import { describe, expect, it } from "vitest";
import { activeSeatIds, matchWinners, scoreRound } from "./scoring";

describe("scoreRound", () => {
  it("emptied: losers pay their rack, the winner gets the sum (joker is 30)", () => {
    const r = scoreRound(
      "emptied",
      [
        { playerId: "a", rack: [] },
        { playerId: "b", rack: ["r5a", "b3a"] },
        { playerId: "c", rack: ["j1"] },
      ],
      "a",
    );
    expect(r.winnerIds).toEqual(["a"]);
    expect(r.scores).toEqual({ a: 38, b: -8, c: -30 });
  });

  it("blocked: lowest total wins and takes the differences, floored", () => {
    const r = scoreRound("blocked", [
      { playerId: "a", rack: ["r3a"] },
      { playerId: "b", rack: ["r9a"] },
      { playerId: "c", rack: ["r4a", "r4b"] },
    ]);
    expect(r.winnerIds).toEqual(["a"]);
    expect(r.scores).toEqual({ a: 11, b: -6, c: -5 });
  });

  it("blocked: tie on points goes to the fewest tiles; a full tie is shared", () => {
    const fewer = scoreRound("blocked", [
      { playerId: "a", rack: ["r3a", "r3b"] },
      { playerId: "b", rack: ["r6a"] },
    ]);
    expect(fewer.winnerIds).toEqual(["b"]);
    expect(fewer.scores).toEqual({ a: 0, b: 0 });
    const shared = scoreRound("blocked", [
      { playerId: "a", rack: ["r2a"] },
      { playerId: "b", rack: ["b2a"] },
      { playerId: "c", rack: ["r9a"] },
    ]);
    expect(shared.winnerIds).toEqual(["a", "b"]);
    expect(shared.scores).toEqual({ a: 3, b: 3, c: -7 });
  });

  it("abandoned: nobody scores", () => {
    const r = scoreRound("abandoned", [
      { playerId: "a", rack: ["r2a"] },
      { playerId: "b", rack: [] },
    ]);
    expect(r.winnerIds).toEqual([]);
    expect(r.scores).toEqual({ a: 0, b: 0 });
  });
});

describe("helpers", () => {
  it("lists active seats and the match winners (ties shared)", () => {
    expect(activeSeatIds({ seatIds: ["a", "b", "c"], removedIds: ["b"] })).toEqual(["a", "c"]);
    expect(matchWinners({ a: 5, b: 5, c: -2 }, ["a", "b", "c"])).toEqual(["a", "b"]);
    expect(matchWinners({}, [])).toEqual([]);
  });
});
