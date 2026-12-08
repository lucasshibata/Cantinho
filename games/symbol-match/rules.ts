import type { GamePlayer } from "@party-games/game-sdk";
import { CARD_COUNT, DECK } from "./deck";
import type { CardData, Input, State } from "./types";

/** All tunable numbers live here. */
export const PILE_SIZE = 10;
export const READY_MS = 3_000;
export const PENALTY_MS = 1_500;
export const FINAL_MS = 8_000;
export const POINTS_PER_CARD = 10;
export const WIN_BONUS = 50;

export function cardData(id: number): CardData {
  return { id, symbols: [...(DECK[id] ?? [])] };
}

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const { type, symbol, seq } = input as { type?: unknown; symbol?: unknown; seq?: unknown };
  if (type !== "pick") return null;
  if (!Number.isInteger(symbol) || (symbol as number) < 0 || (symbol as number) >= CARD_COUNT) {
    return null;
  }
  if (!Number.isInteger(seq) || (seq as number) < 0) return null;
  return { type: "pick", symbol: symbol as number, seq: seq as number };
}

/** True when the symbol is printed on both cards. */
export function sharesSymbol(cardA: number, cardB: number, symbol: number): boolean {
  return (DECK[cardA]?.includes(symbol) ?? false) && (DECK[cardB]?.includes(symbol) ?? false);
}

/** Fisher-Yates with an injected random so tests are reproducible. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return result;
}

export function createInitialState(players: readonly GamePlayer[], random: () => number): State {
  const allIds = Array.from({ length: CARD_COUNT }, (_, i) => i);
  const piles: Record<string, number[]> = {};
  const lockedUntil: Record<string, number> = {};
  const played: Record<string, number> = {};
  // One shuffled deck is dealt: the center and every pile get different cards,
  // so no card exists in two hands. Pile size shrinks when there are many players.
  const deck = shuffle(allIds, random);
  const center = deck.shift() as number;
  const pileSize = Math.max(1, Math.min(PILE_SIZE, Math.floor(deck.length / players.length)));
  players.forEach((p, index) => {
    piles[p.id] = deck.slice(index * pileSize, (index + 1) * pileSize);
    lockedUntil[p.id] = 0;
    played[p.id] = 0;
  });
  return {
    phase: "ready",
    playerIds: players.map((p) => p.id),
    piles,
    pileSize,
    center,
    seq: 0,
    lockedUntil,
    played,
    lastMatch: null,
    winnerId: null,
    readyUntil: null,
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export function beginReady(state: State, now: number): void {
  state.phase = "ready";
  state.readyUntil = now + READY_MS;
}

export function beginPlaying(state: State): void {
  state.phase = "playing";
  state.readyUntil = null;
}

export type PickOutcome = "match" | "wrong" | "locked" | "stale" | "ignored";

export function topCard(state: State, playerId: string): number | null {
  return state.piles[playerId]?.[0] ?? null;
}

export function isLockedOut(state: State, playerId: string, now: number): boolean {
  return (state.lockedUntil[playerId] ?? 0) > now;
}

/**
 * A player claims `symbol` is on both their top card and the center card.
 * Right: their card becomes the center. Wrong: they are locked out for PENALTY_MS.
 */
export function applyPick(state: State, playerId: string, input: Input, now: number): PickOutcome {
  if (state.phase !== "playing") return "ignored";
  const mine = topCard(state, playerId);
  if (mine === null) return "ignored";
  if (input.seq !== state.seq) return "stale";
  if (isLockedOut(state, playerId, now)) return "locked";
  if (!sharesSymbol(mine, state.center, input.symbol)) {
    state.lockedUntil[playerId] = now + PENALTY_MS;
    return "wrong";
  }
  const pile = state.piles[playerId] ?? [];
  pile.shift();
  state.center = mine;
  state.seq += 1;
  state.played[playerId] = (state.played[playerId] ?? 0) + 1;
  state.lastMatch = { playerId, symbol: input.symbol, seq: state.seq };
  if (pile.length === 0) {
    state.phase = "final";
    state.winnerId = playerId;
  }
  return "match";
}

/** Removes a participant who left for good. */
export function dropPlayer(state: State, playerId: string): void {
  state.playerIds = state.playerIds.filter((id) => id !== playerId);
  for (const record of [state.piles, state.lockedUntil, state.played]) {
    Reflect.deleteProperty(record, playerId);
  }
}

/** Points handed to the room: cards placed, plus a bonus for the winner. */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => [
      id,
      (state.played[id] ?? 0) * POINTS_PER_CARD + (state.winnerId === id ? WIN_BONUS : 0),
    ]),
  );
}
