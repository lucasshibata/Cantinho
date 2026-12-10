import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import {
  FINAL_MS,
  HIT_ZONE,
  POINTS_TO_WIN,
  advanceBall,
  applySwing,
  autoServe,
  beginReady,
  beginServe,
  createInitialState,
  distanceToEnd,
  finalScores,
  finishMatch,
  flightProgress,
  otherSide,
  parseInput,
  receiverSide,
  scorePoint,
  sideOf,
} from "./rules";
import type { GameEvent, HostView, Input, PlayerStatus, PlayerView, Side, State } from "./types";

export type {
  GameEvent,
  HostView,
  Input,
  Phase,
  PlayerStatus,
  PlayerView,
  Side,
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

function endGame(room: Room<State>): void {
  clearTimer(room);
  room.endGame(
    finalScores(
      room.state,
      room.players.map((p) => p.id),
    ),
  );
}

function startServe(room: Room<State>): void {
  beginServe(room.state, room.now());
  setTimer(room, room.state.phaseEndsAt === null ? 0 : room.state.phaseEndsAt - room.now(), () => {
    if (autoServe(room.state)) emit(room, { type: "serve", side: room.state.serverSide });
  });
}

function afterPoint(room: Room<State>, scorer: Side): void {
  const s = room.state;
  emit(room, { type: "point", side: scorer });
  if (s.phase === "final") {
    emit(room, { type: "game_over", winnerSide: scorer });
    setTimer(room, FINAL_MS, () => endGame(room));
    return;
  }
  setTimer(room, s.phaseEndsAt === null ? 0 : s.phaseEndsAt - room.now(), () => startServe(room));
}

function remainingMs(room: Room<State>): number | null {
  const { phaseEndsAt } = room.state;
  return phaseEndsAt === null ? null : Math.max(0, phaseEndsAt - room.now());
}

function playerStatus(state: State, playerId: string): PlayerStatus {
  const side = sideOf(state, playerId);
  if (side === null) return "spectator";
  if (state.phase !== "final") return "playing";
  return state.winnerSide === side ? "won" : "lost";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "table-tennis",
  name: "Ping Pong",
  description:
    "Duelo de ping pong para dois: o celular é a raquete. Dê uma raquetada na hora certa para devolver a bola. Quem fizer 5 pontos primeiro vence!",
  minPlayers: 2,
  maxPlayers: 2,
  category: "motion",
  tickRate: 30,
  // Bots look at the ball every tick so they can time their swing.
  botTickMs: 33,

  createState: (players) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    beginReady(room.state, room.now());
    setTimer(room, room.state.phaseEndsAt === null ? 0 : room.state.phaseEndsAt - room.now(), () =>
      startServe(room),
    );
  },

  onPlayerJoin() {
    // Reconnected: same side, same score. Nothing to do.
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (reason !== "left" || s.phase === "final") return;
    const side = sideOf(s, player.id);
    if (side === null) return;
    // The opponent wins by walkover.
    clearTimer(room);
    finishMatch(s, otherSide(side));
    emit(room, { type: "game_over", winnerSide: otherSide(side) });
    setTimer(room, FINAL_MS, () => endGame(room));
  },

  onInput(room, player, input) {
    const s = room.state;
    const side = sideOf(s, player.id);
    if (side === null || input.type !== "swing") return;
    const outcome = applySwing(s, side, input.power, room.now());
    if (outcome.type === "serve") emit(room, { type: "serve", side });
    else if (outcome.type === "hit") emit(room, { type: "hit", side, quality: outcome.quality });
  },

  tick(room, dt) {
    const s = room.state;
    if (s.phase !== "rally") return;
    const step = advanceBall(s, dt);
    if (step.type === "miss") {
      scorePoint(s, step.scorer, room.now());
      afterPoint(room, step.scorer);
    }
    room.sync();
  },

  getHostView(room): HostView {
    const s = room.state;
    const lift = s.phase === "rally" ? 4 * flightProgress(s) * (1 - flightProgress(s)) : 0;
    return {
      phase: s.phase,
      remainingMs: remainingMs(room),
      pointsToWin: POINTS_TO_WIN,
      sides: [
        { playerId: s.playerIds[0], score: s.scores[0], swings: s.swings[0] },
        { playerId: s.playerIds[1], score: s.scores[1], swings: s.swings[1] },
      ],
      serverSide: s.serverSide,
      ball: { x: s.ball.x, y: s.ball.y, lift },
      hits: s.hits,
      winnerSide: s.winnerSide,
      lastPointBy: s.lastPointBy,
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const side = sideOf(s, player.id);
    const opponent = side === null ? null : otherSide(side);
    const incoming = s.phase === "rally" && side !== null && receiverSide(s) === side;
    return {
      phase: s.phase,
      status: playerStatus(s, player.id),
      side,
      myScore: side === null ? 0 : s.scores[side],
      oppScore: opponent === null ? 0 : s.scores[opponent],
      opponentId: opponent === null ? null : s.playerIds[opponent],
      pointsToWin: POINTS_TO_WIN,
      canServe: s.phase === "serving" && side === s.serverSide,
      incoming,
      inZone: incoming && side !== null && distanceToEnd(s, side) <= HIT_ZONE,
      hits: s.hits,
      wonLastPoint: side === null || s.lastPointBy === null ? null : s.lastPointBy === side,
      remainingMs: remainingMs(room),
      winnerId: s.winnerSide === null ? null : s.playerIds[s.winnerSide],
    };
  },
});
