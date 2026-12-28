import { buildDeck } from "./deck";
import { applyInput, createInitialState, startRound, type Ctx } from "./rules";
import type { Card, GameEvent, Input, MatchOptions, State } from "./types";

const DECK = new Map(buildDeck().map((c) => [c.id, c]));

export function cards(...ids: string[]): Card[] {
  return ids.map((id) => {
    const card = DECK.get(id);
    if (!card) throw new Error(`no card ${id}`);
    return card;
  });
}

export const ctx = (now = 0): Ctx => ({ now, random: () => 0.5, configurerId: "a" });

/** A table where "a" is on turn, clockwise. The rest of the deck is the draw pile. */
export function table(
  hands: Record<string, string[]>,
  top: string,
  options: Partial<MatchOptions> = {},
): State {
  const ids = Object.keys(hands);
  const state = createInitialState(ids);
  state.options = { ...state.options, ...options };
  startRound(state, ctx());
  const used = new Set([top, ...Object.values(hands).flat()]);
  for (const id of ids) state.hands[id] = cards(...(hands[id] ?? []));
  state.discard = cards(top);
  state.activeColor = cards(top)[0]?.color ?? "coral";
  state.drawPile = buildDeck().filter((c) => !used.has(c.id));
  state.turnId = "a";
  return state;
}

/** Puts cards on top of the pile: the first id is drawn first. */
export function stackPile(state: State, ...ids: string[]): void {
  state.drawPile = [...state.drawPile.filter((c) => !ids.includes(c.id)), ...cards(...ids).reverse()];
}

export function send(state: State, id: string, input: Input, now = 0): GameEvent[] {
  const result = applyInput(state, id, input, ctx(now));
  if (!result.ok) throw new Error(result.error);
  return result.events;
}

export function refused(state: State, id: string, input: Input, now = 0): string | null {
  const before = JSON.stringify(state);
  const result = applyInput(state, id, input, ctx(now));
  if (result.ok) return null;
  if (JSON.stringify(state) !== before) throw new Error("a refused input changed the state");
  return result.error;
}

export const count = (state: State, id: string): number => state.hands[id]?.length ?? 0;

export const allCards = (state: State): Card[] => [
  ...state.drawPile,
  ...state.discard,
  ...Object.values(state.hands).flat(),
];
