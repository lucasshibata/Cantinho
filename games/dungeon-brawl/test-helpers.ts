import { seededRandom } from "@party-games/game-sdk/testing";
import { afterEach } from "vitest";
import { getCard } from "./cards";
import { type ApplyResult, type Ctx, applyInput, createInitialState } from "./rules";
import type { Card, Input, PlayerState, State } from "./types";

export function ctxWith(random: () => number = seededRandom(7), now = 1000): Ctx {
  return { now, random };
}

/** Constant "random": 0 -> flee die 1 and first pick; 0.99 -> die 6. */
export const LOW = (): number => 0;
export const HIGH = (): number => 0.99;

/** Three seats a, b, c in that order, empty hands, phase "door", a active. */
export function makeState(ids: string[] = ["a", "b", "c"]): State {
  const state = createInitialState(
    ids.map((id) => ({ id, name: id.toUpperCase() })),
    ctxWith(),
    { minSeats: ids.length },
  );
  state.order = [...ids];
  for (const id of ids) {
    const p = player(state, id);
    p.hand = [];
    p.equipped = [];
  }
  state.phase = "door";
  state.activeId = ids[0] as string;
  state.turn = 1;
  state.ready = [...ids];
  state.log = [];
  return state;
}

export function player(state: State, id: string): PlayerState {
  return state.players[id] as PlayerState;
}

export function give(state: State, id: string, cards: string[]): void {
  player(state, id).hand = [...cards];
}

/** Puts cards on top of a deck (the first id is drawn first). */
export function stack(state: State, deck: "dungeon" | "treasure", ids: string[]): void {
  const key = deck === "dungeon" ? "dungeonDeck" : "treasureDeck";
  state[key] = [...state[key], ...[...ids].reverse()];
}

export function act(state: State, id: string, input: Input, ctx: Ctx = ctxWith()): ApplyResult {
  return applyInput(state, id, input, ctx);
}

export function mustOk(result: ApplyResult): void {
  if (!result.ok) throw new Error(`Expected ok, got: ${result.reason}`);
}

export function passAll(state: State, ctx: Ctx = ctxWith()): void {
  for (const id of state.order) {
    if (state.phase !== "combat") return;
    if (player(state, id).dead) continue;
    mustOk(applyInput(state, id, { type: "pass" }, ctx));
  }
}

/** Active player kicks a door with `cardId` on top of the dungeon deck. */
export function kick(state: State, cardId: string, ctx: Ctx = ctxWith()): void {
  stack(state, "dungeon", [cardId]);
  mustOk(applyInput(state, state.activeId, { type: "kick_door" }, ctx));
}

const patched: (() => void)[] = [];

/** Temporarily changes a (seed) card, restored after each test. */
export function patchCard(id: string, patch: Record<string, unknown>): void {
  const card = getCard(id) as Card & Record<string, unknown>;
  const original: Record<string, unknown> = {};
  for (const key of Object.keys(patch)) original[key] = card[key];
  Object.assign(card, patch);
  patched.push(() => {
    for (const key of Object.keys(original)) {
      if (original[key] === undefined) Reflect.deleteProperty(card, key);
      else card[key] = original[key];
    }
  });
}

afterEach(() => {
  while (patched.length > 0) patched.pop()?.();
});
