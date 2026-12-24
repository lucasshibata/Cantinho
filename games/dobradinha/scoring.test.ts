import { describe, expect, it } from "vitest";
import { seededRandom } from "@party-games/game-sdk/testing";
import { chooseStarter, compareHandKeys, handKey, matchWinners, scoreRound } from "./scoring";
import { cards, playingState } from "./test-helpers";
import type { RoundResult, State } from "./types";

function scored(piles: Record<string, number>, forgotten: string | null = null): State {
  const ids = Object.keys(piles);
  const s = playingState(ids, {});
  for (const id of ids) s.scorePiles[id] = cards(...Array.from({ length: piles[id] as number }, (_, i) => `n${(i % 9) + 2}-${i}`));
  s.forgottenId = forgotten;
  return s;
}

describe("scoreRound", () => {
  it("fewest cards = 1st place and N points, most = last and 1 point", () => {
    const lines = scoreRound(scored({ a: 5, b: 2, c: 0 }));
    expect(lines.map((l) => [l.playerId, l.position, l.total])).toEqual([["c", 1, 3], ["b", 2, 2], ["a", 3, 1]]);
  });

  it("ties share the position and skip the next (1,2,2,4)", () => {
    const lines = scoreRound(scored({ a: 9, b: 4, c: 4, d: 1 }));
    expect(lines.map((l) => l.position)).toEqual([1, 2, 2, 4]);
    expect(lines.map((l) => l.positionPoints)).toEqual([4, 2, 2, 1]);
    expect(lines.find((l) => l.playerId === "b")?.tied).toBe(true);
    expect(lines.find((l) => l.playerId === "a")?.tied).toBe(false);
    expect(lines.find((l) => l.playerId === "d")?.positionPoints).toBe(4);
  });

  it("the Forgotten costs one point", () => {
    const lines = scoreRound(scored({ a: 3, b: 1 }, "b"));
    expect(lines.find((l) => l.playerId === "b")).toMatchObject({ forgottenPenalty: -1, positionPoints: 2, total: 1 });
  });

  it("ignores removed seats", () => {
    const s = scored({ a: 3, b: 1, c: 0 });
    s.removedIds = ["a"];
    expect(scoreRound(s).map((l) => l.playerId).sort()).toEqual(["b", "c"]);
    expect(scoreRound(s).find((l) => l.playerId === "c")).toMatchObject({ position: 1, positionPoints: 2 });
  });
});

describe("matchWinners", () => {
  const result = (lines: [string, number, number][]): RoundResult => ({
    round: 3,
    lines: lines.map(([playerId, pileCount, pileValueSum], i) => ({ playerId, pileCount, pileValueSum, position: i + 1, tied: false, positionPoints: 0, forgottenPenalty: 0, total: 0 })),
  });
  const base = (): State => {
    const s = playingState(["a", "b", "c"], {});
    s.points = { a: 6, b: 6, c: 3 };
    return s;
  };

  it("most points wins", () => {
    const s = base();
    s.points = { a: 7, b: 6, c: 3 };
    expect(matchWinners(s)).toEqual(["a"]);
  });

  it("tie: fewer cards in the last round, then lower sum, then shared", () => {
    const s = base();
    s.results = [result([["a", 6, 30], ["b", 4, 50], ["c", 1, 1]])];
    expect(matchWinners(s)).toEqual(["b"]);
    s.results = [result([["a", 4, 30], ["b", 4, 50], ["c", 1, 1]])];
    expect(matchWinners(s)).toEqual(["a"]);
    s.results = [result([["a", 4, 30], ["b", 4, 30], ["c", 1, 1]])];
    expect(matchWinners(s)).toEqual(["a", "b"]);
  });

  it("removed seats cannot win", () => {
    const s = base();
    s.removedIds = ["a"];
    expect(matchWinners(s)).toEqual(["b"]);
  });
});

describe("starter helpers", () => {
  it("compares hands by value descending, specials count 0", () => {
    expect(handKey(cards("n3-0", "wild-0", "n9-0"))).toEqual([9, 3, 0]);
    expect(compareHandKeys([9, 3, 0], [9, 2, 8])).toBeGreaterThan(0);
    expect(compareHandKeys([5], [5])).toBe(0);
  });

  it("random pick only when everything ties", () => {
    const s = playingState(["a", "b"], { a: cards("n9-0"), b: cards("n9-1") });
    const seen = new Set<string>();
    for (let seed = 1; seed < 30; seed++) seen.add(chooseStarter(s, seededRandom(seed)));
    expect(seen.size).toBe(2);
    s.hands["b"] = cards("n8-0");
    for (let seed = 1; seed < 10; seed++) expect(chooseStarter(s, seededRandom(seed))).toBe("a");
  });
});
