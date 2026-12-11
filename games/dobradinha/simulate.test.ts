import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FULL_DECK_SIZE } from "./deck";
import { allCards, applyInput, createInitialState, handLimit, validPlays } from "./rules";
import type { Ctx } from "./rules";
import type { Input, State } from "./types";

const MAX_STEPS = 20_000;
const MATCHES = 1000;

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] as T;
}

/** A random but legal input for whoever has to act (sometimes "forgetting" to draw). */
function randomInput(state: State, random: () => number): { id: string; input: Input } {
  const id = state.turnId;
  if (state.turnStep === "refill") {
    const canDraw = state.drawPile.length > 0 && (state.hands[id]?.length ?? 0) < handLimit(state);
    const forget = !canDraw || random() < 0.3;
    return { id, input: { type: forget ? "end_turn" : "draw" } };
  }
  const options = validPlays(state, id);
  const mustTake = options.length === 0 && state.climb.length > 0;
  if (mustTake || (state.climb.length > 0 && random() < 0.05)) return { id, input: { type: "take_pile" } };
  const option = pick(options, random);
  return {
    id,
    input:
      option.wildValues.length > 0
        ? { type: "play", cardIds: option.cardIds, wildValue: pick(option.wildValues, random) }
        : { type: "play", cardIds: option.cardIds },
  };
}

function checkInvariants(state: State, deckSize: number): void {
  // plain checks: expect() per step is too slow for a million steps
  const total = allCards(state).length;
  if (total !== deckSize) throw new Error(`cards not conserved: ${total} of ${deckSize}`);
  const limit = handLimit(state);
  for (const id of state.seatIds) {
    if ((state.hands[id] ?? []).length > limit) throw new Error(`hand over the limit for ${id}`);
  }
}

function playMatch(seed: number): void {
  const random = seededRandom(seed);
  const seats = 2 + Math.floor(random() * 5);
  const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
  const state = createInitialState(ids.map((id) => ({ id })), random);
  const deckSize = seats === 2 ? FULL_DECK_SIZE - 2 : FULL_DECK_SIZE;
  const ctx = (): Ctx => ({ now: 0, random, connected: () => true, isHuman: () => true, configurerId: "p0" });
  const run = (id: string, input: Input) => {
    const r = applyInput(state, id, input, ctx());
    return r;
  };

  expect(run("p0", { type: "set_options", options: { autoDraw: random() < 0.5, longMatch: random() < 0.5 } }).ok).toBe(true);
  expect(run("p0", { type: "start" }).ok).toBe(true);

  let steps = 0;
  while (state.phase !== "final") {
    if (++steps > MAX_STEPS) throw new Error(`deadlock in match ${seed} (${seats} seats)`);
    checkInvariants(state, deckSize);
    if (state.phase === "round_end") {
      expect(run("p0", { type: "next_round" }).ok).toBe(true);
      continue;
    }
    const before = { len: state.climb.length, value: state.currentValue };
    const picked = randomInput(state, random);
    let input = picked.input;
    const id = picked.id;
    let result = run(id, input);
    if (!result.ok) {
      // refused (e.g. ending the turn with an empty hand): the fallback is to draw
      expect(state.turnStep).toBe("refill");
      expect(input.type).toBe("end_turn");
      input = { type: "draw" };
      result = run(id, input);
    }
    expect(result.ok).toBe(true);
    if (before.len > 0 && state.climb.length > before.len) {
      if (state.currentValue < before.value) throw new Error("value went down inside a climb");
    }
  }
  checkInvariants(state, deckSize);
  expect(state.winnerIds.length).toBeGreaterThan(0);
  expect(state.results).toHaveLength(state.totalRounds);
}

describe("simulation", () => {
  it(`plays ${MATCHES} random matches with no deadlock and all invariants`, () => {
    for (let seed = 1; seed <= MATCHES; seed++) playMatch(seed);
  }, 60_000);
});
