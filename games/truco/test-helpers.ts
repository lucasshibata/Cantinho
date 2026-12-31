import { createTestRoom, makeBot, makePlayer, type TestRoom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { HAND_END_MS, TRICK_END_MS } from "./constants";
import { buildDeck } from "./deck";
import { actingId, advance, applyInput, createInitialState, startMatch, type Ctx } from "./rules";
import game from "./server";
import type { Card, GameEvent, Input, State, Variant } from "./types";

export const IDS = ["a", "b", "c", "d", "e", "f"];
const DECK = new Map(buildDeck({ variant: "mineiro", deck: "full" }).map((c) => [c.id, c]));

export function cards(...ids: string[]): Card[] {
  return ids.map((id) => {
    const card = DECK.get(id);
    if (!card) throw new Error(`no card ${id}`);
    return card;
  });
}
export const card = (id: string): Card => cards(id)[0] as Card;

export const ctx = (now = 0, leaderId = "a"): Ctx => ({ now, random: () => 0.5, leaderId });

export interface TableOptions {
  n?: number;
  variant?: Variant;
  /** Paulista vira (default 7 of clubs: the manilhas are the queens). */
  vira?: string;
  points?: [number, number];
  /** Cards by player; the others keep what was dealt. */
  hands?: Record<string, string[]>;
}

/** A started match where "a" is the "mão" (the dealer is the last seat). */
export function table({
  n = 2,
  variant = "paulista",
  vira = "7-clubs",
  points = [0, 0],
  hands = {},
}: TableOptions = {}): State {
  const state = createInitialState(IDS.slice(0, n).map((id) => ({ id, name: id, isBot: false })));
  state.options.variant = variant;
  startMatch(state, ctx());
  state.points = [...points];
  // Deals again with the wanted score: the dealer moves one seat, from the one before "last".
  state.phase = "hand_end";
  state.hand = 1;
  state.dealerId = IDS[n - 2] ?? "a";
  advance(state, ctx());
  if (variant === "paulista") state.vira = card(vira);
  for (const [id, list] of Object.entries(hands)) state.hands[id] = cards(...list);
  return state;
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

export const play = (state: State, id: string, slot = 0, faceDown = false): GameEvent[] =>
  send(state, id, { type: "play", slot, faceDown });

/** Plays a card by id for whoever holds it on turn. */
export function playCard(state: State, id: string, cardId: string, faceDown = false): GameEvent[] {
  expect(state.turnId).toBe(id);
  const slot = (state.hands[id] ?? []).findIndex((c) => c?.id === cardId);
  return play(state, id, slot, faceDown);
}

/** Plays one full trick from who is on turn, one card per player in table order, then ends the pause. */
export function trick(state: State, ...cardIds: string[]): void {
  for (const cardId of cardIds) playCard(state, state.turnId, cardId);
  advance(state, ctx());
}

export interface RoomOptions {
  n?: number;
  bots?: number;
  seed?: number;
  variant?: Variant;
  turnMs?: number | null;
}

export type Room = TestRoom<State>;

/** A server room past the setup ("a" is the VIP). */
export function startedRoom({
  n = 4,
  bots = 0,
  seed = 3,
  variant = "paulista",
  turnMs = 30_000,
}: RoomOptions = {}): Room {
  const players = IDS.slice(0, n).map((id, i) =>
    i >= n - bots ? makeBot(id) : makePlayer(id, { isVip: i === 0 }),
  );
  const room = createTestRoom(game, players, { seed });
  game.onStart(room);
  input(room, "a", { type: "set_options", options: { variant, turnMs: turnMs as 15_000 } });
  input(room, "a", { type: "start" });
  return room;
}

export function input(room: Room, id: string, raw: unknown): void {
  const player = room.getPlayer(id) ?? makePlayer(id);
  const parsed = game.parseInput(raw);
  if (!parsed) throw new Error("bad input");
  game.onInput(room, player, parsed);
}

export const hostView = (room: Room) => game.getHostView(room);
export const view = (room: Room, id: string) =>
  game.getPlayerView(room, room.getPlayer(id) ?? makePlayer(id));

export function drop(room: Room, id: string): void {
  room.setPlayers(room.players.map((p) => (p.id === id ? { ...p, connected: false } : p)));
  const player = room.getPlayer(id);
  if (player) game.onPlayerLeave(room, player, "disconnected");
}

export function comeBack(room: Room, id: string): void {
  room.setPlayers(room.players.map((p) => (p.id === id ? { ...p, connected: true } : p)));
  const player = room.getPlayer(id);
  if (player) game.onPlayerJoin(room, player);
}

export function quit(room: Room, id: string): void {
  const player = room.getPlayer(id);
  room.setPlayers(room.players.filter((p) => p.id !== id));
  if (player) game.onPlayerLeave(room, player, "left");
}

export const passPause = (room: Room): void => room.advance(Math.max(TRICK_END_MS, HAND_END_MS));
export const other = (state: State): string => actingId(state) as string;
