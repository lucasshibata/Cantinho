import { seededRandom } from "@party-games/game-sdk/testing";
import { createInitialState, type Ctx } from "./rules";
import type { Face, State } from "./types";

export function makeCtx(overrides: Partial<Ctx> = {}): Ctx {
  return {
    now: 0,
    random: seededRandom(3),
    connected: () => true,
    isHuman: () => true,
    ...overrides,
  };
}

/** A fresh match (turn not started: `startFirstTurn` is up to the test). */
export function newState(seats: string[], seed = 1): State {
  return createInitialState(
    seats.map((id) => ({ id })),
    seededRandom(seed),
  );
}

/** Sets the dice on the table as if they were rolled once (`rollsUsed` 1). */
export function setDice(state: State, faces: Face[]): void {
  state.dice = faces.map((face) => ({ face, reroll: false }));
  state.rollsUsed = 1;
  state.phase = "rolling";
}

/** Gives a "keep" card (by definition id) to a monster, taking it out of the deck/market. */
export function giveCard(state: State, id: string, defId: string): string {
  const match = (c: string | null): boolean => c !== null && c.startsWith(`${defId}#`);
  let card = state.deck.find(match) ?? state.market.find(match) ?? state.discard.find(match);
  if (!card) throw new Error(`no ${defId} available`);
  state.deck = state.deck.filter((c) => c !== card);
  state.discard = state.discard.filter((c) => c !== card);
  state.market = state.market.map((c) => (c === card ? null : c));
  card = card as string;
  (state.monsters[id] as { cards: string[] }).cards.push(card);
  return card;
}

/** Puts a card (by definition id) in a market slot, returning the displaced card to the deck. */
export function putInMarket(state: State, slot: number, defId: string): void {
  const match = (c: string | null): boolean => c !== null && c.startsWith(`${defId}#`);
  const card = state.deck.find(match) ?? state.market.find(match) ?? state.discard.find(match);
  if (!card) throw new Error(`no ${defId} available`);
  state.deck = state.deck.filter((c) => c !== card);
  state.discard = state.discard.filter((c) => c !== card);
  state.market = state.market.map((c) => (c === card ? null : c));
  const old = state.market[slot];
  if (old) state.deck.push(old);
  state.market[slot] = card;
}

/** Every card id in the match, wherever it is (must stay equal to the full deck). */
export function allCards(state: State): string[] {
  return [
    ...state.deck,
    ...state.market.filter((c): c is string => c !== null),
    ...state.discard,
    ...state.seatIds.flatMap((id) => state.monsters[id]?.cards ?? []),
  ];
}
