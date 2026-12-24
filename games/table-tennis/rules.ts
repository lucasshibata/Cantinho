/**
 * Rules of 3D table tennis (pure). The physics (physics.ts) reports what happens to the ball
 * (hit, bounce, net, fell) and these functions decide who gets the point and move the phases.
 * Everything mutates the given state in place and knows nothing about rooms, clocks or timers
 * (the caller passes `now` in room milliseconds), so it is trivial to test.
 */
import type { GamePlayer } from "@party-games/game-sdk";
import {
  FINAL_MS,
  POINTS_TO_WIN,
  POINT_PAUSE_MS,
  POINT_SCORE,
  READY_MS,
  RESUME_MS,
  SERVES_PER_TURN,
  SERVE_TIMEOUT_MS,
  TOSS_FORWARD,
  TOSS_MISS_HEIGHT,
  TOSS_SPEED,
  WIN_BONUS,
  WIN_BY,
} from "./config";
import { createPaddleState } from "./paddle";
import type { BallState, Input, Phase, PointReason, Quat, Side, State, Vec3 } from "./types";

export {
  FINAL_MS,
  POINTS_TO_WIN,
  POINT_PAUSE_MS,
  POINT_SCORE,
  READY_MS,
  RESUME_MS,
  SERVE_TIMEOUT_MS,
  WIN_BONUS,
};

/* ------------------------------------- Input validation ------------------------------------- */

/** A unit quaternion from a phone is within this of length 1 (it is re-normalized anyway). */
const QUAT_TOLERANCE = 0.2;
/** Phone accelerations are clamped to this many m/s^2 per axis. */
const MAX_ACCEL = 200;

function finiteTuple(value: unknown, length: number): number[] | null {
  if (!Array.isArray(value) || value.length !== length) return null;
  for (const item of value) if (typeof item !== "number" || !Number.isFinite(item)) return null;
  return value as number[];
}

/** Validates an untrusted input (strict: anything unexpected is rejected). */
export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const raw = input as { type?: unknown; q?: unknown; a?: unknown; t?: unknown };
  if (raw.type === "serve") return { type: "serve" };
  if (raw.type === "recalibrate") return { type: "recalibrate" };
  if (raw.type !== "pose") return null;

  const q = finiteTuple(raw.q, 4);
  if (!q) return null;
  const [qx = 0, qy = 0, qz = 0, qw = 0] = q;
  const norm = Math.hypot(qx, qy, qz, qw);
  if (Math.abs(norm - 1) > QUAT_TOLERANCE) return null;
  if (typeof raw.t !== "number" || !Number.isFinite(raw.t)) return null;

  let a: Vec3 | null = null;
  if (raw.a !== null && raw.a !== undefined) {
    const tuple = finiteTuple(raw.a, 3);
    if (!tuple) return null;
    const limit = (v: number): number => Math.min(MAX_ACCEL, Math.max(-MAX_ACCEL, v));
    a = [limit(tuple[0] ?? 0), limit(tuple[1] ?? 0), limit(tuple[2] ?? 0)];
  }
  const quat: Quat = [qx / norm, qy / norm, qz / norm, qw / norm];
  return { type: "pose", q: quat, a, t: raw.t };
}

/* ------------------------------------------ Helpers ------------------------------------------ */

export const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);

export function sideOf(state: State, playerId: string): Side | null {
  if (state.playerIds[0] === playerId) return 0;
  if (state.playerIds[1] === playerId) return 1;
  return null;
}

/** The serve changes every SERVES_PER_TURN points (also at deuce), side 0 starts. */
export function serverFor(scores: readonly [number, number]): Side {
  return (Math.floor((scores[0] + scores[1]) / SERVES_PER_TURN) % 2) as Side;
}

/** Side the ball is flying towards (null when it is not moving along x). */
export function receiverSide(state: State): Side | null {
  const hitter = state.ball.lastHitBy;
  return hitter === null ? null : otherSide(hitter);
}

/** Does the host show a ball in this state? */
export function isBallVisible(state: State): boolean {
  const phase = state.phase === "paused" ? state.resumePhase : state.phase;
  return phase === "toss" || phase === "rally" || phase === "point" || phase === "final";
}

function idleBall(): BallState {
  return { pos: [0, 0.3, 0], vel: [0, 0, 0], lastHitBy: null, bounces: [0, 0], isServe: false };
}

export function createInitialState(players: readonly GamePlayer[]): State {
  const [a, b] = players;
  return {
    phase: "ready",
    resumePhase: null,
    playerIds: [a?.id ?? "", b?.id ?? ""],
    scores: [0, 0],
    serverSide: 0,
    ball: idleBall(),
    paddles: [createPaddleState(0), createPaddleState(1)],
    accumulator: 0,
    simTime: 0,
    steps: 0,
    hits: 0,
    rallyId: 0,
    phaseEndsAt: null,
    winnerSide: null,
    lastPointBy: null,
    lastPointReason: null,
  };
}

/* ------------------------------------------ Phases ------------------------------------------ */

export function beginReady(state: State, now: number): void {
  state.phase = "ready";
  state.phaseEndsAt = now + READY_MS;
}

/** New point: the ball waits (hidden) for the server's tap. */
export function beginServe(state: State, now: number): void {
  state.phase = "serving";
  state.serverSide = serverFor(state.scores);
  state.ball = idleBall();
  state.hits = 0;
  state.rallyId += 1;
  state.phaseEndsAt = now + SERVE_TIMEOUT_MS;
}

/** The server's tap (or the timeout): the ball goes up in front of the server's paddle. */
export function startToss(state: State): boolean {
  if (state.phase !== "serving") return false;
  const side = state.serverSide;
  const paddle = state.paddles[side].pose.pos;
  const forward = side === 0 ? 1 : -1;
  state.phase = "toss";
  state.phaseEndsAt = null;
  state.ball = {
    pos: [paddle[0] + forward * TOSS_FORWARD, Math.max(paddle[1], 0.15), paddle[2]],
    vel: [0, TOSS_SPEED, 0],
    lastHitBy: null,
    bounces: [0, 0],
    isServe: true,
  };
  return true;
}

export interface Fault {
  /** Side that wins the point. */
  scorer: Side;
  reason: PointReason;
}

/** Can this paddle hit the ball now? The server in the toss; anyone but the last hitter in a rally. */
export function canHit(state: State, side: Side): boolean {
  if (state.phase === "toss") return side === state.serverSide;
  if (state.phase === "rally") return state.ball.lastHitBy !== side;
  return false;
}

/** A paddle touched the ball. Returns a fault when this hit loses the point. */
export function registerHit(state: State, side: Side): Fault | null {
  const ball = state.ball;
  if (state.phase === "toss") {
    state.phase = "rally";
    state.hits = 1;
    ball.lastHitBy = side;
    ball.bounces = [0, 0];
    ball.isServe = true;
    return null;
  }
  if (state.phase !== "rally") return null;
  if (ball.bounces[side] === 0) return { scorer: otherSide(side), reason: "no_bounce" };
  state.hits += 1;
  ball.lastHitBy = side;
  ball.bounces = [0, 0];
  ball.isServe = false;
  return null;
}

/** The ball bounced on `side`'s half of the table. */
export function registerBounce(state: State, side: Side): Fault | null {
  const ball = state.ball;
  if (state.phase === "toss") {
    return { scorer: otherSide(state.serverSide), reason: "toss_missed" };
  }
  if (state.phase !== "rally" || ball.lastHitBy === null) return null;
  const hitter = ball.lastHitBy;
  const opponent = otherSide(hitter);
  ball.bounces[side] += 1;
  if (side === hitter) {
    // Own half: only a serve may do it, exactly once, before the opponent's half.
    if (ball.isServe && ball.bounces[hitter] === 1 && ball.bounces[opponent] === 0) return null;
    return { scorer: opponent, reason: ball.isServe ? "bad_serve" : "out" };
  }
  if (ball.bounces[opponent] >= 2) return { scorer: hitter, reason: "double_bounce" };
  if (ball.isServe && ball.bounces[hitter] === 0) return { scorer: opponent, reason: "bad_serve" };
  return null;
}

/** The ball hit the net and bounced back (a clean net cord that goes over is not reported). */
export function registerNet(state: State): Fault | null {
  if (state.phase !== "rally" || state.ball.lastHitBy === null) return null;
  return { scorer: otherSide(state.ball.lastHitBy), reason: "net" };
}

/** The ball fell below table level: decides who is at fault. */
export function judgeFallenBall(state: State): Fault | null {
  const ball = state.ball;
  if (ball.pos[1] >= TOSS_MISS_HEIGHT) return null;
  if (state.phase === "toss") return { scorer: otherSide(state.serverSide), reason: "toss_missed" };
  if (state.phase !== "rally" || ball.lastHitBy === null) return null;
  const hitter = ball.lastHitBy;
  const opponent = otherSide(hitter);
  // Bounced on the receiver's half once and nobody returned it: the receiver missed.
  if (ball.bounces[opponent] >= 1) return { scorer: hitter, reason: "missed" };
  return { scorer: opponent, reason: ball.isServe ? "bad_serve" : "out" };
}

/** Awards a point. Ends the match at POINTS_TO_WIN with a WIN_BY lead, else pauses before the next serve. */
export function scorePoint(state: State, scorer: Side, reason: PointReason, now: number): void {
  state.scores[scorer] += 1;
  state.lastPointBy = scorer;
  state.lastPointReason = reason;
  const mine = state.scores[scorer];
  const theirs = state.scores[otherSide(scorer)];
  if (mine >= POINTS_TO_WIN && mine - theirs >= WIN_BY) {
    finishMatch(state, scorer, now);
    return;
  }
  state.phase = "point";
  state.phaseEndsAt = now + POINT_PAUSE_MS;
}

export function finishMatch(state: State, winner: Side, now: number): void {
  state.phase = "final";
  state.resumePhase = null;
  state.phaseEndsAt = now + FINAL_MS;
  state.winnerSide = winner;
}

/** `leaver` left for good: the opponent wins. */
export function walkover(state: State, leaver: Side, now: number): void {
  const winner = otherSide(leaver);
  state.lastPointBy = winner;
  state.lastPointReason = "walkover";
  finishMatch(state, winner, now);
}

/* ---------------------------------------- Pause/resume ---------------------------------------- */

const PAUSABLE: readonly Phase[] = ["ready", "serving", "toss", "rally", "point"];

/** A human dropped: freezes the match. During the resume countdown it goes back to waiting. */
export function pauseMatch(state: State): boolean {
  if (state.phase === "paused") {
    state.phaseEndsAt = null;
    return true;
  }
  if (!PAUSABLE.includes(state.phase)) return false;
  state.resumePhase = state.phase;
  state.phase = "paused";
  state.phaseEndsAt = null;
  return true;
}

/** Everyone is back: starts the resume countdown. */
export function beginResume(state: State, now: number): boolean {
  if (state.phase !== "paused") return false;
  state.phaseEndsAt = now + RESUME_MS;
  return true;
}

export type Advance = "serving" | "toss" | "resumed" | "end" | null;

/** The timer of the current phase ran out (`phaseEndsAt`): moves to the next phase. */
export function advancePhase(state: State, now: number): Advance {
  switch (state.phase) {
    case "ready":
    case "point":
      beginServe(state, now);
      return "serving";
    case "serving":
      return startToss(state) ? "toss" : null;
    case "paused": {
      if (state.phaseEndsAt === null || state.resumePhase === null) return null;
      const phase = state.resumePhase;
      state.phase = phase;
      state.resumePhase = null;
      state.phaseEndsAt =
        phase === "ready"
          ? now + READY_MS
          : phase === "serving"
            ? now + SERVE_TIMEOUT_MS
            : phase === "point"
              ? now + POINT_PAUSE_MS
              : null;
      return "resumed";
    }
    case "final":
      return "end";
    default:
      return null;
  }
}

/** Points handed to the room: points scored, plus a bonus for the winner. */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => {
      const side = sideOf(state, id);
      if (side === null) return [id, 0];
      // + 1: losing without a point is still 2nd place (the room gives nothing for 0).
      return [id, 1 + state.scores[side] * POINT_SCORE + (state.winnerSide === side ? WIN_BONUS : 0)];
    }),
  );
}
