import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { needsToAct } from "./betting";
import { setUp, step } from "./random-play";
import { leaderId } from "./rules";
import { isPaused, seatOf } from "./state";
import { isEligible } from "./table";
import { Table } from "./test-helpers";
import type { Mode } from "./types";

/** The match can always go on. */
function checkAlive(t: Table): void {
  const { state } = t;
  if (state.phase === "hand" || state.phase === "result" || state.phase === "final") {
    expect(state.clock).not.toBeNull();
    expect((state.clock?.left ?? null) !== null).toBe(isPaused(state));
  }
  if (state.clock?.kind === "turn" && state.phase === "hand") {
    const seat = state.turnId ? seatOf(state, state.turnId) : undefined;
    expect(seat && needsToAct(state, seat)).toBe(true);
  }
  if (state.phase === "waiting" && !isPaused(state)) {
    expect(state.seats.filter((s) => isEligible(state, s)).length).toBeLessThan(2);
  }
}

function checkCards(t: Table): void {
  const { state } = t;
  if (state.phase !== "hand" && state.phase !== "result") return;
  const cards = [...state.deck, ...state.board, ...state.seats.flatMap((s) => s.cards)];
  expect(new Set(cards).size).toBe(cards.length);
  expect(cards.length).toBeLessThanOrEqual(52);
}

/** Without more interference, the match reaches its end. */
function drain(t: Table): void {
  const leader = () => leaderId(t.state, t.players) as string;
  t.tv(true);
  if (t.state.leaderPaused) t.ok(leader(), { type: "resume" });
  if (t.state.phase !== "final" && !t.state.ending) t.ok(leader(), { type: "end" });
  for (let i = 0; i < 100 && t.state.phase !== "final"; i++) t.expire();
  expect(t.state.phase).toBe("final");
  expect(t.state.standings).not.toBeNull();
}

function play(seed: number, mode: Mode): number {
  const random = seededRandom(seed);
  const ids = Array.from({ length: 2 + (seed % 8) }, (_, i) => `p${i}`);
  const t = new Table(ids, {}, seed);
  let next = 100;
  setUp(t, random, mode);
  for (let i = 0; i < 220 && t.state.phase !== "final"; i++) {
    step(t, random, () => `p${next++}`);
    checkAlive(t);
    checkCards(t);
    if (leaderId(t.state, t.players) === null) return t.state.handNo;
  }
  const hands = t.state.handNo;
  drain(t);
  return hands;
}

describe("fuzz", () => {
  it.each(["cash", "tournament"] as const)(
    "keeps chips and never gets stuck (%s)",
    (mode) => {
      let hands = 0;
      for (let seed = 1; seed <= 120; seed++) hands += play(seed, mode);
      expect(hands).toBeGreaterThan(400);
    },
    30_000,
  );
});
