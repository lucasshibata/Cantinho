import type { GamePlayer } from "@party-games/game-sdk";
import type { HitQuality, Input, Side, State } from "./types";

/** All tunable numbers live here. */
export const READY_MS = 4_000;
export const SERVE_TIMEOUT_MS = 7_000;
export const POINT_PAUSE_MS = 2_000;
export const FINAL_MS = 8_000;
export const POINTS_TO_WIN = 5;

/** Ball speed in table lengths per second: starts slow and speeds up along the rally. */
export const BASE_SPEED = 0.5;
export const SPEED_STEP = 0.035;
export const MAX_SPEED = 1.4;
/** The ball can be hit when it is within this distance of the player's end. */
export const HIT_ZONE = 0.25;
/** The ball may go this far past the end before the point is lost (covers network lag). */
export const MISS_MARGIN = 0.05;
/** After any swing (hit or not) the same player must wait. Stops swing spamming. */
export const SWING_COOLDOWN_MS = 400;
export const LATERAL_MAX = 0.9;
/** Longest tick we simulate in one step (a stalled server must not teleport the ball). */
export const MAX_STEP_MS = 100;

export const POINT_SCORE = 10;
export const WIN_BONUS = 30;

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const { type, power } = input as { type?: unknown; power?: unknown };
  if (type !== "swing") return null;
  if (power === undefined) return { type: "swing", power: 0.6 };
  if (typeof power !== "number" || !Number.isFinite(power)) return null;
  return { type: "swing", power: Math.min(1, Math.max(0, power)) };
}

export const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);

/** Side the ball is flying towards. */
export const receiverSide = (state: State): Side => (state.ball.dir === 1 ? 1 : 0);

/** Distance from the ball to `side`'s end of the table (negative once it is past it). */
export function distanceToEnd(state: State, side: Side): number {
  return side === 0 ? state.ball.x : 1 - state.ball.x;
}

export function sideOf(state: State, playerId: string): Side | null {
  if (state.playerIds[0] === playerId) return 0;
  if (state.playerIds[1] === playerId) return 1;
  return null;
}

/** The server changes every two points, like real table tennis. */
export function serverFor(scores: readonly [number, number]): Side {
  return (Math.floor((scores[0] + scores[1]) / 2) % 2) as Side;
}

function ballAtServer(side: Side): State["ball"] {
  return {
    x: side === 0 ? 0 : 1,
    y: 0,
    vy: 0,
    dir: side === 0 ? 1 : -1,
    speed: BASE_SPEED,
    fromX: side === 0 ? 0 : 1,
  };
}

export function createInitialState(players: readonly GamePlayer[]): State {
  const [a, b] = players;
  return {
    phase: "ready",
    playerIds: [a?.id ?? "", b?.id ?? ""],
    scores: [0, 0],
    serverSide: 0,
    ball: ballAtServer(0),
    hits: 0,
    lastSwingAt: [null, null],
    swings: [0, 0],
    phaseEndsAt: null,
    winnerSide: null,
    lastPointBy: null,
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export function beginReady(state: State, now: number): void {
  state.phase = "ready";
  state.phaseEndsAt = now + READY_MS;
}

/** Puts the ball at the server's end, waiting for the serve swing. */
export function beginServe(state: State, now: number): void {
  state.phase = "serving";
  state.serverSide = serverFor(state.scores);
  state.ball = ballAtServer(state.serverSide);
  state.hits = 0;
  state.phaseEndsAt = now + SERVE_TIMEOUT_MS;
}

function launch(state: State): void {
  state.phase = "rally";
  state.phaseEndsAt = null;
  state.ball.speed = BASE_SPEED;
  state.ball.fromX = state.ball.x;
}

/** Serves without a swing (the server player took too long). */
export function autoServe(state: State): boolean {
  if (state.phase !== "serving") return false;
  launch(state);
  return true;
}

export type SwingOutcome =
  | { type: "ignored" }
  | { type: "serve" }
  | { type: "whiff" }
  | { type: "hit"; quality: HitQuality };

function qualityOf(t: number, power: number): HitQuality {
  if (power < 0.3) return "weak";
  return t >= 0.1 && t <= 0.5 ? "perfect" : "good";
}

/** One swing from `side`. Serves, returns the ball, or just wastes the swing. */
export function applySwing(state: State, side: Side, power: number, now: number): SwingOutcome {
  if (state.phase === "serving") {
    if (side !== state.serverSide) return { type: "ignored" };
    state.swings[side] += 1;
    launch(state);
    return { type: "serve" };
  }
  if (state.phase !== "rally") return { type: "ignored" };

  const last = state.lastSwingAt[side];
  if (last !== null && now - last < SWING_COOLDOWN_MS) return { type: "ignored" };
  state.lastSwingAt[side] = now;
  state.swings[side] += 1;

  const distance = distanceToEnd(state, side);
  if (side !== receiverSide(state) || distance > HIT_ZONE) return { type: "whiff" };

  const t = Math.min(1, Math.max(0, distance / HIT_ZONE));
  const ball = state.ball;
  state.hits += 1;
  ball.dir = ball.dir === 1 ? -1 : 1;
  ball.fromX = ball.x;
  ball.speed = Math.min(MAX_SPEED, (BASE_SPEED + state.hits * SPEED_STEP) * (0.85 + 0.3 * power));
  // Hitting early or late sends the ball to different sides of the table.
  const lateral = Math.min(1, Math.max(-1, (t - 0.3) * 2.2)) * LATERAL_MAX;
  ball.vy = side === 0 ? lateral : -lateral;
  return { type: "hit", quality: qualityOf(t, power) };
}

export type StepOutcome = { type: "flying" } | { type: "miss"; scorer: Side };

/** Moves the ball by `dtMs`. Reports a miss when it gets past the receiver. */
export function advanceBall(state: State, dtMs: number): StepOutcome {
  if (state.phase !== "rally") return { type: "flying" };
  const dt = Math.min(MAX_STEP_MS, Math.max(0, dtMs)) / 1000;
  const ball = state.ball;
  ball.x += ball.dir * ball.speed * dt;
  ball.y += ball.vy * dt;
  if (ball.y > 1) {
    ball.y = 2 - ball.y;
    ball.vy = -ball.vy;
  } else if (ball.y < -1) {
    ball.y = -2 - ball.y;
    ball.vy = -ball.vy;
  }
  const receiver = receiverSide(state);
  if (distanceToEnd(state, receiver) < -MISS_MARGIN) {
    return { type: "miss", scorer: otherSide(receiver) };
  }
  return { type: "flying" };
}

/** Awards a point. Ends the match at `POINTS_TO_WIN`, otherwise pauses before the next serve. */
export function scorePoint(state: State, scorer: Side, now: number): void {
  state.scores[scorer] += 1;
  state.lastPointBy = scorer;
  if (state.scores[scorer] >= POINTS_TO_WIN) {
    finishMatch(state, scorer);
    return;
  }
  state.phase = "point";
  state.phaseEndsAt = now + POINT_PAUSE_MS;
}

export function finishMatch(state: State, winner: Side): void {
  state.phase = "final";
  state.phaseEndsAt = null;
  state.winnerSide = winner;
}

/** Points handed to the room: points scored, plus a bonus for the winner. */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => {
      const side = sideOf(state, id);
      if (side === null) return [id, 0];
      return [id, state.scores[side] * POINT_SCORE + (state.winnerSide === side ? WIN_BONUS : 0)];
    }),
  );
}

/** 0..1 progress of the ball along its current flight (for the arc). */
export function flightProgress(state: State): number {
  const toX = state.ball.dir === 1 ? 1 : 0;
  const span = Math.abs(toX - state.ball.fromX);
  if (span === 0) return 0;
  return Math.min(1, Math.max(0, Math.abs(state.ball.x - state.ball.fromX) / span));
}
