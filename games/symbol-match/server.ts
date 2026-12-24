import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import {
  FINAL_MS,
  PENALTY_MS,
  READY_MS,
  applyPick,
  beginPlaying,
  beginReady,
  cardData,
  createInitialState,
  dropPlayer,
  finalScores,
  isLockedOut,
  parseInput,
  topCard,
} from "./rules";
import type { GameEvent, HostView, Input, PlayerStatus, PlayerView, State } from "./types";

export type {
  CardData,
  GameEvent,
  HostView,
  Input,
  LastMatch,
  Phase,
  PlayerStatus,
  PlayerView,
  State,
} from "./types";

/** Pending timer per game state (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, Cancel>();

function emit(room: Room<State>, event: GameEvent): void {
  room.emit(event);
}

function setTimer(room: Room<State>, ms: number, callback: () => void): void {
  timers.get(room.state)?.();
  timers.set(room.state, room.schedule(ms, callback));
}

function clearTimer(room: Room<State>): void {
  timers.get(room.state)?.();
  timers.delete(room.state);
}

const allIds = (room: Room<State>): string[] => room.players.map((p) => p.id);

function endEarly(room: Room<State>): void {
  clearTimer(room);
  room.endGame(finalScores(room.state, allIds(room)));
}

function remainingMs(room: Room<State>): number | null {
  const { readyUntil } = room.state;
  return room.state.phase === "ready" && readyUntil !== null
    ? Math.max(0, readyUntil - room.now())
    : null;
}

function playerStatus(room: Room<State>, playerId: string): PlayerStatus {
  const s = room.state;
  if (!s.playerIds.includes(playerId)) return "spectator";
  if (s.phase === "final") return s.winnerId === playerId ? "won" : "lost";
  if (s.phase === "ready") return "ready";
  return isLockedOut(s, playerId, room.now()) ? "locked" : "playing";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "symbol-match",
  name: "Par Perfeito",
  description:
    "Cada um tem uma pilha de cartas. Ache o desenho igual entre a sua carta e a do meio e jogue por cima. Quem esvaziar a pilha primeiro vence!",
  minPlayers: 2,
  maxPlayers: 8,
  hasTutorial: true,
  soloPlayers: 3,

  createState: (players, random) => createInitialState(players, random),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, room.now(), () => room.random()),

  onStart(room) {
    beginReady(room.state, room.now());
    setTimer(room, READY_MS, () => beginPlaying(room.state));
  },

  onPlayerJoin() {
    // Reconnected: keeps the pile. Nothing to do.
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (reason !== "left" || s.phase === "final") return;
    dropPlayer(s, player.id);
    if (s.playerIds.length < 2) endEarly(room);
  },

  onInput(room, player, input) {
    const outcome = applyPick(room.state, player.id, input, room.now());
    if (outcome === "wrong") {
      emit(room, { type: "wrong", playerId: player.id });
      // The runtime syncs after scheduled callbacks: this refreshes views when the lockout ends.
      room.schedule(PENALTY_MS, () => undefined);
      return;
    }
    if (outcome !== "match") return;
    emit(room, { type: "match", playerId: player.id, symbol: input.symbol });
    if (room.state.phase === "final") {
      emit(room, { type: "game_over", winnerId: room.state.winnerId });
      setTimer(room, FINAL_MS, () => room.endGame(finalScores(room.state, allIds(room))));
      room.announceEnd(FINAL_MS);
    }
  },

  getHostView(room): HostView {
    const s = room.state;
    const now = room.now();
    return {
      phase: s.phase,
      center: cardData(s.center),
      pileSize: s.pileSize,
      players: s.playerIds.map((playerId) => ({
        playerId,
        cardsLeft: s.piles[playerId]?.length ?? 0,
        lockedOut: s.phase === "playing" && isLockedOut(s, playerId, now),
      })),
      lastMatch: s.lastMatch,
      winnerId: s.winnerId,
      remainingMs: remainingMs(room),
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const now = room.now();
    const status = playerStatus(room, player.id);
    const mine = status === "spectator" ? null : topCard(s, player.id);
    return {
      phase: s.phase,
      status,
      center: cardData(s.center),
      seq: s.seq,
      myCard: mine === null ? null : cardData(mine),
      cardsLeft: s.piles[player.id]?.length ?? 0,
      pileSize: s.pileSize,
      lockedMs: status === "locked" ? Math.max(0, (s.lockedUntil[player.id] ?? 0) - now) : 0,
      remainingMs: remainingMs(room),
      opponents: s.playerIds
        .filter((id) => id !== player.id)
        .map((playerId) => ({ playerId, cardsLeft: s.piles[playerId]?.length ?? 0 })),
      lastMatch: s.lastMatch,
      winnerId: s.winnerId,
    };
  },
});
