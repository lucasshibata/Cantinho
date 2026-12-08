import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import {
  FINAL_MS,
  GO_TIMEOUT_MS,
  ROUND_RESULT_MS,
  applyPress,
  beginGo,
  createInitialState,
  departedIds,
  dropPlayer,
  finishRound,
  getReadyDelay,
  isLastRound,
  isRoundComplete,
  parseInput,
  pointsForPosition,
  rankTotals,
  startRound,
  waitingFor,
} from "./rules";
import type { GameEvent, HostView, Input, PlayerStatus, PlayerView, State } from "./types";

export type { GameEvent, HostView, Input, Phase, PlayerStatus, PlayerView, State } from "./types";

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

const connectedIds = (room: Room<State>): string[] =>
  room.players.filter((p) => p.connected).map((p) => p.id);

function scores(room: Room<State>): Record<string, number> {
  return Object.fromEntries(room.players.map((p) => [p.id, room.state.totals[p.id] ?? 0]));
}

function endEarly(room: Room<State>): void {
  clearTimer(room);
  room.endGame(scores(room));
}

function beginRound(room: Room<State>, round: number): void {
  startRound(room.state, round);
  setTimer(room, getReadyDelay(room.random), () => goNow(room));
}

function goNow(room: Room<State>): void {
  beginGo(room.state, room.now());
  emit(room, { type: "go" });
  setTimer(room, GO_TIMEOUT_MS, () => endRound(room));
  if (isRoundComplete(room.state, connectedIds(room))) endRound(room);
}

function endRound(room: Room<State>): void {
  if (room.state.phase !== "go") return;
  finishRound(room.state);
  emit(room, { type: "round_end" });
  setTimer(room, ROUND_RESULT_MS, () => {
    if (isLastRound(room.state)) {
      room.state.phase = "final";
      setTimer(room, FINAL_MS, () => room.endGame(scores(room)));
    } else {
      beginRound(room, room.state.round + 1);
    }
  });
}

/** Drops departed players and ends the game if nobody is left. Returns true if ended. */
function reconcile(room: Room<State>): boolean {
  for (const id of departedIds(room.state, room.players)) dropPlayer(room.state, id);
  if (room.players.length < 1) {
    endEarly(room);
    return true;
  }
  return false;
}

function playerStatus(state: State, id: string): PlayerStatus {
  if (!(id in state.totals)) return "spectator";
  if (state.lockedOut.includes(id)) return "locked";
  const pressed = state.presses.some((p) => p.playerId === id);
  if (state.phase === "get_ready") return "waiting";
  if (state.phase === "go") return pressed ? "pressed" : "go";
  if (state.phase === "round_result") return pressed ? "pressed" : "missed";
  return "waiting";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "buzzer",
  name: "Quem aperta primeiro",
  description:
    "Espere o sinal e aperte o botão mais rápido que todo mundo. Quem queimar a largada fica de fora!",
  minPlayers: 2,
  maxPlayers: 12,

  createState: (players) => createInitialState(players),
  parseInput,

  onStart(room) {
    if (reconcile(room)) return;
    beginRound(room, 1);
  },

  onPlayerJoin() {
    // Reconnected: waited for again if the round is still open. Nothing to do.
  },

  onPlayerLeave(room) {
    if (reconcile(room)) return;
    if (isRoundComplete(room.state, connectedIds(room))) endRound(room);
  },

  onInput(room, player, input) {
    if (input.type !== "press") return;
    const outcome = applyPress(room.state, player.id, room.now());
    if (outcome === "false_start") {
      emit(room, { type: "false_start", playerId: player.id });
      return;
    }
    if (outcome !== "accepted") return;
    if (room.state.presses.length === 1) emit(room, { type: "first_press", playerId: player.id });
    if (isRoundComplete(room.state, connectedIds(room))) endRound(room);
  },

  getHostView(room): HostView {
    const s = room.state;
    const showPresses = s.phase === "go" || s.phase === "round_result";
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: s.totalRounds,
      remainingMs:
        s.phase === "go" && s.goDeadline !== null ? Math.max(0, s.goDeadline - room.now()) : null,
      presses: showPresses
        ? s.presses.map((p, i) => ({
            playerId: p.playerId,
            position: i + 1,
            reactionMs: p.reactionMs,
            points: pointsForPosition(i),
          }))
        : [],
      lockedOut:
        s.phase === "get_ready" || s.phase === "go" || s.phase === "round_result"
          ? s.lockedOut
          : [],
      waitingFor: s.phase === "go" ? waitingFor(s, connectedIds(room)) : [],
      nobodyPressed: s.phase === "round_result" && s.presses.length === 0,
      ranking: rankTotals(
        s.totals,
        room.players.map((p) => p.id),
      ),
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const index = s.presses.findIndex((p) => p.playerId === player.id);
    const press = index >= 0 ? s.presses[index] : undefined;
    const ranking = rankTotals(
      s.totals,
      room.players.map((p) => p.id),
    );
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: s.totalRounds,
      status: playerStatus(s, player.id),
      position: press ? index + 1 : null,
      reactionMs: press ? press.reactionMs : null,
      points: press && s.phase === "round_result" ? pointsForPosition(index) : 0,
      total: s.totals[player.id] ?? 0,
      rank: ranking.find((r) => r.playerId === player.id)?.rank ?? null,
    };
  },
});
