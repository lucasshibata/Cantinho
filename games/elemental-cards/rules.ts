import type { GamePlayer } from "@party-games/game-sdk";
import type { Card, Element, Input, Outcome, Reason, RoundRecord, State } from "./types";

/** All tunable numbers live here. */
export const TOTAL_ROUNDS = 5;
export const HAND_SIZE = TOTAL_ROUNDS;
export const MIN_VALUE = 1;
export const MAX_VALUE = 12;
/** Cards from this value up are "strong": they glow (and will get their own attacks later). */
export const HIGH_CARD_VALUE = 10;
export const CHOOSE_MS = 25_000;
/** Long enough for the attack animation (~3.4 s, attacks.ts) plus reading the result. */
export const REVEAL_MS = 6_500;
export const FINAL_MS = 8_000;

export const ELEMENTS: readonly Element[] = ["fire", "water", "ice"];

/** Each element beats the one it maps to: water > fire > ice > water. */
const BEATS: Record<Element, Element> = { water: "fire", fire: "ice", ice: "water" };

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

export function makeCard(element: Element, value: number): Card {
  return { id: `${element}-${value}`, element, value };
}

/** Parses `<element>-<value>`; null when it isn't a real card. */
export function parseCardId(id: unknown): Card | null {
  if (typeof id !== "string") return null;
  const [element, rawValue, ...rest] = id.split("-");
  if (rest.length > 0 || !isElement(element) || rawValue === undefined) return null;
  if (!/^\d+$/.test(rawValue)) return null;
  const value = Number(rawValue);
  if (value < MIN_VALUE || value > MAX_VALUE) return null;
  return makeCard(element, value);
}

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const { type, cardId } = input as { type?: unknown; cardId?: unknown };
  if (type !== "play" || !parseCardId(cardId)) return null;
  return { type: "play", cardId: cardId as string };
}

/** Result of `a` against `b`: "win" if `a` beats `b`. */
export function compareCards(a: Card, b: Card): { outcome: Outcome; reason: Reason } {
  if (a.element !== b.element) {
    return { outcome: BEATS[a.element] === b.element ? "win" : "lose", reason: "element" };
  }
  if (a.value === b.value) return { outcome: "draw", reason: "draw" };
  return { outcome: a.value > b.value ? "win" : "lose", reason: "value" };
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

/** Every card of the game, once (each player shuffles their own copy). */
export function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const element of ELEMENTS) {
    for (let value = MIN_VALUE; value <= MAX_VALUE; value++) deck.push(makeCard(element, value));
  }
  return deck;
}

/** A random hand of distinct cards. */
export function dealHand(random: () => number, size = HAND_SIZE): Card[] {
  return shuffle(fullDeck(), random).slice(0, size);
}

export function createInitialState(players: readonly GamePlayer[], random: () => number): State {
  const hands: Record<string, Card[]> = {};
  const decks: Record<string, Card[]> = {};
  const wins: Record<string, number> = {};
  for (const p of players) {
    const deck = shuffle(fullDeck(), random);
    hands[p.id] = deck.splice(0, HAND_SIZE);
    decks[p.id] = deck;
    wins[p.id] = 0;
  }
  return {
    phase: "choosing",
    round: 0,
    totalRounds: TOTAL_ROUNDS,
    playerIds: players.map((p) => p.id),
    hands,
    decks,
    chosen: {},
    deadline: null,
    history: [],
    wins,
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export function startRound(state: State, round: number, now: number): void {
  state.phase = "choosing";
  state.round = round;
  state.chosen = {};
  state.deadline = now + CHOOSE_MS;
}

export type PlayOutcome = "accepted" | "ignored";

/** Registers the player's pick. Rejects wrong phase, strangers, repeats and cards not in hand. */
export function playCard(state: State, playerId: string, cardId: string): PlayOutcome {
  if (state.phase !== "choosing") return "ignored";
  const hand = state.hands[playerId];
  if (!hand || playerId in state.chosen) return "ignored";
  if (!hand.some((c) => c.id === cardId)) return "ignored";
  state.chosen[playerId] = cardId;
  return "accepted";
}

export function isRoundComplete(state: State): boolean {
  return state.playerIds.every((id) => id in state.chosen);
}

/** Picks a random card from the hand of every player who hasn't chosen. Returns their ids. */
export function autoPlayMissing(state: State, random: () => number): string[] {
  const auto: string[] = [];
  for (const id of state.playerIds) {
    if (id in state.chosen) continue;
    const hand = state.hands[id] ?? [];
    const card = hand[Math.floor(random() * hand.length)];
    if (card) {
      state.chosen[id] = card.id;
      auto.push(id);
    }
  }
  return auto;
}

/**
 * Takes the played card out of the hand and puts the top card of the player's own deck in the
 * same slot (no refill after the last round, or when the deck is empty).
 */
export function replaceCard(state: State, playerId: string, cardId: string, refill: boolean): void {
  const hand = [...(state.hands[playerId] ?? [])];
  const index = hand.findIndex((c) => c.id === cardId);
  if (index < 0) return;
  const drawn = refill ? state.decks[playerId]?.shift() : undefined;
  if (drawn) hand[index] = drawn;
  else hand.splice(index, 1);
  state.hands[playerId] = hand;
}

/** Resolves the round: replaces the played cards in the hands and scores the winner. */
export function resolveRound(state: State, autoIds: readonly string[]): RoundRecord {
  const plays = state.playerIds.flatMap((playerId) => {
    const card = (state.hands[playerId] ?? []).find((c) => c.id === state.chosen[playerId]);
    return card ? [{ playerId, card, auto: autoIds.includes(playerId) }] : [];
  });
  const refill = !isLastRound(state);
  for (const play of plays) replaceCard(state, play.playerId, play.card.id, refill);
  const [first, second] = plays;
  let winnerId: string | null = null;
  let reason: Reason = "draw";
  if (first && second) {
    const result = compareCards(first.card, second.card);
    reason = result.reason;
    if (result.outcome === "win") winnerId = first.playerId;
    if (result.outcome === "lose") winnerId = second.playerId;
  }
  if (winnerId) state.wins[winnerId] = (state.wins[winnerId] ?? 0) + 1;
  const record: RoundRecord = { round: state.round, plays, winnerId, reason };
  state.history.push(record);
  state.chosen = {};
  state.deadline = null;
  state.phase = "reveal";
  return record;
}

export function isLastRound(state: State): boolean {
  return state.round >= state.totalRounds;
}

/** Players with the most round wins (more than one on a tie). */
export function matchWinners(state: State): string[] {
  const best = Math.max(0, ...state.playerIds.map((id) => state.wins[id] ?? 0));
  const winners = state.playerIds.filter((id) => (state.wins[id] ?? 0) === best);
  return winners.length === 1 ? winners : [];
}

/** Points handed to the room: one per round won. */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(playerIds.map((id) => [id, state.wins[id] ?? 0]));
}

/** True when a participant listed in the state is no longer in the room. */
export function hasDeparted(state: State, present: readonly GamePlayer[]): boolean {
  return state.playerIds.some((id) => !present.some((p) => p.id === id));
}
