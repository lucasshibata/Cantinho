import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import {
  FINAL_MS,
  READY_MS,
  ROUND_MS,
  applyPump,
  beginPlaying,
  beginReady,
  createInitialState,
  dropPlayer,
  finalScores,
  finishRound,
  parseInput,
  rankOf,
} from "./rules";
import type { GameEvent, HostView, Input, PlayerStatus, PlayerView, State } from "./types";

export type {
  GameEvent,
  HostPlayerInfo,
  HostView,
  Input,
  Phase,
  PlayerStatus,
  PlayerView,
  State,
} from "./types";

/** Pending phase timer per game state (kept out of the JSON-friendly state). */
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

function endGame(room: Room<State>): void {
  clearTimer(room);
  room.endGame(finalScores(room.state, allIds(room)));
}

function endRound(room: Room<State>): void {
  finishRound(room.state);
  emit(room, { type: "game_over", winnerIds: room.state.winnerIds });
  setTimer(room, FINAL_MS, () => endGame(room));
}

function remainingMs(room: Room<State>): number | null {
  const { phaseEndsAt } = room.state;
  return phaseEndsAt === null ? null : Math.max(0, phaseEndsAt - room.now());
}

function playerStatus(state: State, playerId: string): PlayerStatus {
  if (!state.playerIds.includes(playerId)) return "spectator";
  if (state.phase === "ready") return "ready";
  if (state.phase === "playing") return "playing";
  return state.winnerIds.includes(playerId) ? "won" : "lost";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "balloon-pump",
  name: "Enche Balão",
  description:
    "Segure o celular de lado e mexa para cima e para baixo como uma bomba de ar. Quem estourar mais balões em 40 segundos vence!",
  minPlayers: 1,
  maxPlayers: 8,
  category: "motion",

  createState: (players) => createInitialState(players),
  parseInput,

  onStart(room) {
    beginReady(room.state, room.now());
    setTimer(room, READY_MS, () => {
      beginPlaying(room.state, room.now());
      setTimer(room, ROUND_MS, () => endRound(room));
    });
  },

  onPlayerJoin() {
    // Reconnected: keeps their balloons. Nothing to do.
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (reason !== "left" || s.phase === "final") return;
    dropPlayer(s, player.id);
    if (s.playerIds.length === 0) endGame(room);
  },

  onInput(room, player, input) {
    if (input.type !== "pump") return;
    const outcome = applyPump(room.state, player.id, room.now());
    if (outcome === "pop") {
      const popped = room.state.progress[player.id]?.popped ?? 0;
      emit(room, { type: "pop", playerId: player.id, popped });
    }
  },

  getHostView(room): HostView {
    const s = room.state;
    return {
      phase: s.phase,
      remainingMs: remainingMs(room),
      roundMs: ROUND_MS,
      players: s.playerIds.map((playerId) => {
        const p = s.progress[playerId];
        return {
          playerId,
          pumps: p?.pumps ?? 0,
          needed: p?.needed ?? 1,
          popped: p?.popped ?? 0,
          totalPumps: p?.totalPumps ?? 0,
        };
      }),
      winnerIds: s.winnerIds,
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const mine = s.progress[player.id];
    const best = s.playerIds
      .filter((id) => id !== player.id)
      .map((playerId) => ({ playerId, popped: s.progress[playerId]?.popped ?? 0 }))
      .sort((a, b) => b.popped - a.popped)[0];
    return {
      phase: s.phase,
      status: playerStatus(s, player.id),
      pumps: mine?.pumps ?? 0,
      needed: mine?.needed ?? 1,
      popped: mine?.popped ?? 0,
      rank: mine ? rankOf(s, player.id) : 0,
      playerCount: s.playerIds.length,
      bestOpponent: best ?? null,
      remainingMs: remainingMs(room),
      winnerIds: s.winnerIds,
    };
  },
});
