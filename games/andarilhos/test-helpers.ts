import { createTestRoom, makePlayer, type TestRoom } from "@party-games/game-sdk/testing";
import { SHOW_ENCOUNTER_MS, WALK_MAX_MS } from "./config";
import game, { type State } from "./server";

/** Test-only helpers: a match already past the pick, with chosen travelers. */

export const IDS = ["a", "b", "c", "d", "e"];
/** Their abilities only matter where a test says so. */
const QUIET = ["collector", "storyteller", "painter", "bather", "farmer"];

export type Match = TestRoom<State>;

export function lobby(n: number, seed = 5): Match {
  const players = IDS.slice(0, n).map((id, i) => makePlayer(id, { isVip: i === 0 }));
  const room = createTestRoom(game, players, { seed });
  game.onStart(room);
  return room;
}

export function send(room: Match, id: string, raw: unknown): void {
  const player = room.getPlayer(id);
  const input = game.parseInput(raw);
  if (!player || input === null) throw new Error("bad input");
  game.onInput(room, player, input);
}

/** Everybody picks; `travelers` in seat order replaces the offers. */
export function start(n: number, travelers: readonly string[] = [], seed = 5): Match {
  const room = lobby(n, seed);
  room.state.seats.forEach((seat, i) => (seat.offers = [travelers[i] ?? QUIET[i] ?? "collector"]));
  for (const seat of room.state.seats) send(room, seat.playerId, { type: "pick", travelerId: seat.offers[0] });
  return room;
}

export function seat(room: Match, id: string) {
  const found = room.state.seats.find((s) => s.playerId === id);
  if (!found) throw new Error(`no seat ${id}`);
  return found;
}

/** Gives `id` the turn, walks to `position` and waits for the arrival. */
export function goTo(room: Match, id: string, position: number): void {
  room.state.turnId = id;
  room.state.phase = "move";
  send(room, id, { type: "move", position });
  room.advance(WALK_MAX_MS);
}

/** Ends the reading time of a stop. */
export const pass = (room: Match) => room.advance(SHOW_ENCOUNTER_MS);

export function setConnected(room: Match, id: string, connected: boolean): void {
  const player = room.getPlayer(id);
  if (!player) throw new Error("no player");
  const next = { ...player, connected };
  room.setPlayers(room.players.map((p) => (p.id === id ? next : p)));
  if (connected) game.onPlayerJoin(room, next);
  else game.onPlayerLeave(room, next, "disconnected");
}

export function leave(room: Match, id: string): void {
  const player = room.getPlayer(id);
  if (!player) throw new Error("no player");
  room.setPlayers(room.players.filter((p) => p.id !== id));
  game.onPlayerLeave(room, player, "left");
}

export const lastRejection = (room: Match) =>
  [...room.events].reverse().find((e) => (e as { type: string }).type === "rejected");
