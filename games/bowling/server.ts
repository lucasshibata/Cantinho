import { defineGame } from "@party-games/game-sdk";
import type { Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import {
  FINAL_MS,
  READY_MS,
  beginAiming,
  currentPlayer,
  dropPlayer,
  finalScores,
  finishGame,
  finishRoll,
  frameMarks,
  frameTotals,
  createInitialState,
  isDone,
  nextTurn,
  parseInput,
  playerById,
  progress,
  rankOf,
  setAim,
  standingCount,
  startRoll,
  totalScore,
} from "./rules";
import type {
  GameEvent,
  HostPlayerInfo,
  HostView,
  Input,
  PlayerStatus,
  PlayerView,
  State,
} from "./types";

export type {
  GameEvent,
  HostPlayerInfo,
  HostView,
  Input,
  Phase,
  PlayerStatus,
  PlayerView,
  ResultKind,
  RollInfo,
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

/** How long until the phase set by the rules functions ends. */
function untilPhaseEnds(room: Room<State>): number {
  const { phaseEndsAt } = room.state;
  return phaseEndsAt === null ? 0 : Math.max(0, phaseEndsAt - room.now());
}

function finish(room: Room<State>): void {
  finishGame(room.state);
  emit(room, { type: "game_over", winnerIds: room.state.winnerIds });
  setTimer(room, FINAL_MS, () => endGame(room));
  room.announceEnd(FINAL_MS);
}

/** Gives the turn to the next player, or ends the game when everybody is done. */
function advance(room: Room<State>): void {
  if (!nextTurn(room.state)) {
    finish(room);
    return;
  }
  beginAiming(room.state, room.now());
  const playerId = currentPlayer(room.state)?.id;
  // Nobody should hold the game up: when the time is over the ball is thrown for them.
  setTimer(room, untilPhaseEnds(room), () => {
    if (playerId) throwBall(room, playerId, { aim: room.state.aim, power: 0.5, spin: 0 });
  });
}

function throwBall(
  room: Room<State>,
  playerId: string,
  params: { aim: number; power: number; spin: number },
): void {
  const s = room.state;
  if (!startRoll(s, playerId, params, room.random, room.now())) return;
  emit(room, { type: "roll", playerId });
  setTimer(room, untilPhaseEnds(room), () => {
    finishRoll(s, room.now());
    const result = s.lastResult;
    if (result) emit(room, { type: "result", ...result });
    setTimer(room, untilPhaseEnds(room), () => advance(room));
  });
}

function playerInfo(playerId: string, state: State): HostPlayerInfo {
  const rolls = playerById(state, playerId)?.rolls ?? [];
  return {
    playerId,
    marks: frameMarks(rolls),
    totals: frameTotals(rolls),
    total: totalScore(rolls),
    done: progress(rolls).done,
  };
}

function remainingMs(room: Room<State>): number | null {
  const { phaseEndsAt } = room.state;
  return phaseEndsAt === null ? null : Math.max(0, phaseEndsAt - room.now());
}

function statusOf(state: State, playerId: string): PlayerStatus {
  const player = playerById(state, playerId);
  if (!player) return "spectator";
  if (state.phase === "final") return state.winnerIds.includes(playerId) ? "won" : "lost";
  if (isDone(player)) return "done";
  return currentPlayer(state)?.id === playerId && state.phase === "aiming" ? "turn" : "waiting";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "bowling",
  name: "Boliche",
  description:
    "Boliche em 3D como no Wii: segure o botão, balance o celular como se fosse a bola e solte para jogar. A vez passa para o próximo a cada jogada. 10 frames, vence quem somar mais pontos!",
  minPlayers: 1,
  maxPlayers: 6,
  category: "motion",

  createState: (players: readonly GamePlayer[]) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    room.state.phase = "ready";
    room.state.phaseEndsAt = room.now() + READY_MS;
    setTimer(room, READY_MS, () => advance(room));
  },

  onPlayerJoin() {
    // Reconnected: keeps their rolls. Nothing to do.
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (reason !== "left" || s.phase === "final") return;
    const wasTurn = currentPlayer(s)?.id === player.id;
    dropPlayer(s, player.id);
    if (s.players.length === 0) {
      endGame(room);
      return;
    }
    // During the roll/result animation the normal flow carries on to the next player.
    if (wasTurn && s.phase === "aiming") advance(room);
  },

  onInput(room, player, input) {
    const s = room.state;
    if (input.type === "aim") {
      setAim(s, player.id, input.x);
      return;
    }
    throwBall(room, player.id, input);
  },

  getHostView(room): HostView {
    const s = room.state;
    const current = currentPlayer(s);
    const status = current ? progress(current.rolls) : null;
    return {
      phase: s.phase,
      remainingMs: remainingMs(room),
      turnPlayerId: current?.id ?? null,
      frame: status ? status.frame + 1 : 1,
      ball: status ? status.ball + 1 : 1,
      aim: s.aim,
      standing: current ? [...current.standing] : Array.from({ length: 10 }, () => true),
      roll: s.roll,
      lastResult: s.lastResult,
      players: s.players.map((p) => playerInfo(p.id, s)),
      winnerIds: s.winnerIds,
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const mine = playerById(s, player.id);
    const current = currentPlayer(s);
    const status = mine ? progress(mine.rolls) : null;
    return {
      phase: s.phase,
      status: statusOf(s, player.id),
      isMyTurn: s.phase === "aiming" && current?.id === player.id,
      turnPlayerId: current?.id ?? null,
      frame: status ? Math.min(10, status.frame + 1) : 1,
      ball: status ? status.ball + 1 : 1,
      standingCount: mine ? standingCount(mine) : 10,
      total: mine ? totalScore(mine.rolls) : 0,
      remainingMs: remainingMs(room),
      lastResult: s.lastResult,
      winnerIds: s.winnerIds,
      rank: mine ? rankOf(s, player.id) : 0,
      playerCount: s.players.length,
    };
  },
});
