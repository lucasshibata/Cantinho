import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import {
  HIT_GOOD_SPEED,
  HIT_SMASH_SPEED,
  POINTS_TO_WIN,
  SYNC_EVERY_TICKS,
  TICK_RATE,
} from "./config";
import { stepWorld } from "./physics";
import type { PhysicsHooks } from "./physics";
import { displayPose, resetPaddle, setPoseTarget } from "./paddle";
import {
  advancePhase,
  beginReady,
  beginResume,
  canHit,
  createInitialState,
  finalScores,
  isBallVisible,
  judgeFallenBall,
  otherSide,
  parseInput,
  pauseMatch,
  registerBounce,
  registerHit,
  registerNet,
  scorePoint,
  sideOf,
  startToss,
  walkover,
} from "./rules";
import type { Fault } from "./rules";
import type {
  GameEvent,
  HitQuality,
  HostSide,
  HostView,
  Input,
  PlayerStatus,
  PlayerView,
  State,
} from "./types";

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

/** The phone clock restarts after a page reload: older timestamps this far back are accepted. */
const CLOCK_RESET_GAP_MS = 5_000;

interface PhaseTimer {
  cancel: Cancel;
  at: number;
}

/** Pending phase timer and tick counter per game state (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, PhaseTimer>();
const tickCounts = new WeakMap<State, number>();

const emit = (room: Room<State>, event: GameEvent): void => room.emit(event);

function clearTimer(room: Room<State>): void {
  timers.get(room.state)?.cancel();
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

/** Keeps exactly one timer armed for the current `phaseEndsAt` (none when it is null). */
function syncTimer(room: Room<State>): void {
  const s = room.state;
  const current = timers.get(s);
  const at = s.phaseEndsAt;
  if (at === null) {
    clearTimer(room);
    return;
  }
  if (current?.at === at) return;
  current?.cancel();
  const cancel = room.schedule(Math.max(0, at - room.now()), () => {
    timers.delete(s);
    const result = advancePhase(s, room.now());
    if (result === "end") {
      endGame(room);
      return;
    }
    if (result === "toss") emit(room, { type: "toss", side: s.serverSide });
    if (result === "resumed") emit(room, { type: "resumed" });
    syncTimer(room);
  });
  timers.set(s, { cancel, at });
  if (s.phase === "final") room.announceEnd(at - room.now());
}

function qualityOf(speed: number): HitQuality {
  if (speed >= HIT_SMASH_SPEED) return "smash";
  return speed >= HIT_GOOD_SPEED ? "good" : "weak";
}

/** Awards the point decided by a fault and announces it. */
function award(room: Room<State>, fault: Fault): void {
  const s = room.state;
  scorePoint(s, fault.scorer, fault.reason, room.now());
  emit(room, { type: "point", side: fault.scorer, reason: fault.reason });
  if (s.phase === "final") emit(room, { type: "game_over", winnerSide: fault.scorer });
  syncTimer(room);
  room.sync();
}

function makeHooks(room: Room<State>): PhysicsHooks {
  const s = room.state;
  const settle = (fault: Fault | null): void => {
    if (fault) award(room, fault);
  };
  return {
    canHit: (side) => canHit(s, side),
    onHit(side, speed) {
      emit(room, { type: "hit", side, quality: qualityOf(speed) });
      settle(registerHit(s, side));
    },
    onBounce(side) {
      emit(room, { type: "bounce", side });
      settle(registerBounce(s, side));
    },
    onNet() {
      emit(room, { type: "net" });
      settle(registerNet(s));
    },
    afterStep() {
      settle(judgeFallenBall(s));
    },
  };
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

/** Every human participant is connected (bots never count as absent). */
function everyoneBack(room: Room<State>): boolean {
  return room.players.every((p) => p.isBot || p.connected);
}

function hostSide(room: Room<State>, index: 0 | 1): HostSide {
  const s = room.state;
  const id = s.playerIds[index];
  const player = room.getPlayer(id);
  return {
    playerId: id,
    score: s.scores[index],
    paddle: displayPose(s.paddles[index]),
    away: player !== undefined && !player.isBot && !player.connected,
  };
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "table-tennis",
  name: "Ping Pong",
  description:
    "Ping pong 3D para dois: o celular é a sua raquete. Incline e gire o aparelho para posicionar, balance para rebater e vença quem chegar primeiro a 11 pontos!",
  minPlayers: 2,
  maxPlayers: 2,
  category: "motion",
  tickRate: TICK_RATE,
  // Bots send a fresh pose every tick (the runtime never goes below 16 ms).
  botTickMs: 16,

  createState: (players) => createInitialState(players),
  parseInput,
  // Phone orientation arrives ~60 times per second per player: the tick syncs instead.
  isQuietInput: (input) => input.type === "pose" || input.type === "recalibrate",

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    beginReady(room.state, room.now());
    syncTimer(room);
  },

  onPlayerJoin(room, player) {
    const s = room.state;
    const side = sideOf(s, player.id);
    if (side === null) return;
    // A reloaded phone restarts its clock: forget the old timestamp.
    s.paddles[side].lastInputT = null;
    if (s.phase === "paused" && everyoneBack(room) && beginResume(s, room.now())) syncTimer(room);
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (s.phase === "final") return;
    const side = sideOf(s, player.id);
    if (side === null) return;
    if (reason === "left") {
      walkover(s, side, room.now());
      emit(room, { type: "game_over", winnerSide: otherSide(side) });
      syncTimer(room);
      return;
    }
    if (player.isBot) return;
    if (pauseMatch(s)) emit(room, { type: "paused" });
    syncTimer(room);
  },

  onInput(room, player, input) {
    const s = room.state;
    const side = sideOf(s, player.id);
    if (side === null) return;
    const paddle = s.paddles[side];
    if (input.type === "pose") {
      const last = paddle.lastInputT;
      if (last !== null && input.t <= last && last - input.t < CLOCK_RESET_GAP_MS) return;
      paddle.lastInputT = input.t;
      setPoseTarget(paddle, input.q, input.a);
    } else if (input.type === "recalibrate") {
      resetPaddle(paddle, side);
    } else if (s.phase === "serving" && side === s.serverSide && startToss(s)) {
      emit(room, { type: "toss", side });
      syncTimer(room);
    }
  },

  tick(room, dtMs) {
    const s = room.state;
    if (s.phase === "paused") return;
    const before = s.phase;
    stepWorld(s, dtMs / 1000, makeHooks(room));
    const ticks = (tickCounts.get(s) ?? 0) + 1;
    tickCounts.set(s, ticks);
    if (ticks % SYNC_EVERY_TICKS === 0 || s.phase !== before) room.sync();
  },

  getHostView(room): HostView {
    const s = room.state;
    return {
      phase: s.phase,
      simTime: s.simTime,
      remainingMs: remainingMs(room),
      pointsToWin: POINTS_TO_WIN,
      sides: [hostSide(room, 0), hostSide(room, 1)],
      serverSide: s.serverSide,
      ball: isBallVisible(s) ? { pos: s.ball.pos, vel: s.ball.vel } : null,
      hits: s.hits,
      winnerSide: s.winnerSide,
      lastPointBy: s.lastPointBy,
      lastPointReason: s.lastPointReason,
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const side = sideOf(s, player.id);
    const opponent = side === null ? null : otherSide(side);
    return {
      phase: s.phase,
      status: playerStatus(s, player.id),
      side,
      myScore: side === null ? 0 : s.scores[side],
      oppScore: opponent === null ? 0 : s.scores[opponent],
      opponentId: opponent === null ? null : s.playerIds[opponent],
      pointsToWin: POINTS_TO_WIN,
      canServe: s.phase === "serving" && side === s.serverSide,
      incoming:
        s.phase === "rally" &&
        side !== null &&
        s.ball.lastHitBy !== null &&
        s.ball.lastHitBy !== side,
      hits: s.hits,
      wonLastPoint: side === null || s.lastPointBy === null ? null : s.lastPointBy === side,
      lastPointReason: s.lastPointReason,
      remainingMs: remainingMs(room),
      winnerId: s.winnerSide === null ? null : s.playerIds[s.winnerSide],
      paused: s.phase === "paused",
    };
  },
});
