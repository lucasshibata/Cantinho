/**
 * Ball physics (pure): fixed-step simulation of ball, table, net and paddles.
 *
 * `stepWorld` accumulates real time and runs steps of PHYSICS_DT (120 Hz). In each step the
 * paddles move (paddle.ts), then the ball moves along a straight segment (semi-implicit Euler)
 * and the FIRST event inside the segment is resolved at its exact time, then the rest of the
 * segment continues with the new velocity. Events: paddle hit (continuous detection, so even
 * a 14 m/s ball cannot tunnel through the blade), net, table bounce.
 *
 * The rules live in rules.ts and are called through `PhysicsHooks`; this file knows nothing
 * about points. Hooks may change `state.phase` (e.g. to "point"): the ball stops reacting to
 * paddles and the net, and just falls.
 */
import {
  AIM_ASSIST,
  AIR_DRAG,
  ASSIST_TARGET_DEPTH,
  BALL_RADIUS,
  GRAVITY,
  HIT_COOLDOWN_MS,
  MAX_FRAME_TIME,
  MAX_HIT_SPEED,
  MIN_HIT_SPEED,
  NET_HEIGHT,
  NET_OVERHANG,
  NET_RESTITUTION,
  PADDLE_RADIUS,
  PADDLE_RESTITUTION,
  PADDLE_THICKNESS,
  PADDLE_VELOCITY_TRANSFER,
  PHYSICS_DT,
  SERVE_AIM_ASSIST,
  TABLE_FRICTION,
  TABLE_LENGTH,
  TABLE_RESTITUTION,
  TABLE_WIDTH,
} from "./config";
import { add, clamp, dot, length, lerpVec, normalize, quatSlerp, scale, sub } from "./math";
import { isBallForSide, paddleNormal, updatePaddle } from "./paddle";
import type { PaddlePose, PaddleState, Side, State, Vec3 } from "./types";

/** Called by the physics when something happens. All optional. */
export interface PhysicsHooks {
  /** Can this side's paddle hit the ball right now? (rules: not twice in a row, serve, ...) */
  canHit?(side: Side): boolean;
  /** A paddle hit the ball; `speed` is the outgoing speed. Velocity is already applied. */
  onHit?(side: Side, speed: number): void;
  /** The ball bounced on the table, on this side's half. */
  onBounce?(side: Side): void;
  /** The ball hit the net and bounced back. */
  onNet?(): void;
  /** After every physics step (judge balls that fell off the table, etc.). */
  afterStep?(): void;
}

/** Ball below this height is "dead" for the physics once the point is over. */
const FREE_FALL_FLOOR = -2;
/** Net is only hit when the ball center is below the net top plus this part of the radius. */
const NET_CORD_MARGIN = 0.5;
/** Table edge test for bounces. */
const HALF_LENGTH = TABLE_LENGTH / 2;
const HALF_WIDTH = TABLE_WIDTH / 2;

const isLive = (state: State): boolean => state.phase === "toss" || state.phase === "rally";

const sideOfX = (x: number): Side => (x < 0 ? 0 : 1);

/* ------------------------------------ Prediction ------------------------------------ */

export interface FlightBounce {
  side: Side;
  pos: Vec3;
  t: number;
}

export interface Flight {
  bounces: FlightBounce[];
  /** Height of the ball center when it crossed x = 0 (null if it did not cross). */
  netY: number | null;
  /** The ball hit the net (and the prediction stopped there). */
  netHit: boolean;
  /** Simulated time (s) when the prediction stopped. */
  t: number;
}

export interface FlightOptions {
  /** Longest time to simulate, seconds. */
  maxT?: number;
  /** Stop after this many table bounces. */
  maxBounces?: number;
  /** Time step. */
  dt?: number;
  /** Called with every simulated point (to find where the ball crosses a plane). */
  onSample?(t: number, pos: Vec3, vel: Vec3, flight: Flight): void;
}

/**
 * Cheap ballistic prediction of a free ball: gravity, drag, table bounces and the net. No
 * paddles. Used by the aim assist and by the bots.
 */
export function predictFlight(pos: Vec3, vel: Vec3, options: FlightOptions = {}): Flight {
  const maxT = options.maxT ?? 3;
  const maxBounces = options.maxBounces ?? 3;
  const dt = options.dt ?? 1 / 60;
  let p: Vec3 = [...pos];
  let v: Vec3 = [...vel];
  const flight: Flight = { bounces: [], netY: null, netHit: false, t: 0 };
  let t = 0;
  while (t < maxT) {
    v = [
      v[0] * (1 - AIR_DRAG * dt),
      (v[1] - GRAVITY * dt) * (1 - AIR_DRAG * dt),
      v[2] * (1 - AIR_DRAG * dt),
    ];
    const next: Vec3 = [p[0] + v[0] * dt, p[1] + v[1] * dt, p[2] + v[2] * dt];
    if (p[0] * next[0] < 0 || next[0] === 0) {
      const s = p[0] === next[0] ? 0 : -p[0] / (next[0] - p[0]);
      const y = p[1] + (next[1] - p[1]) * s;
      const z = p[2] + (next[2] - p[2]) * s;
      if (Math.abs(z) <= HALF_WIDTH + NET_OVERHANG) {
        flight.netY = y;
        if (y > 0 && y < NET_HEIGHT + BALL_RADIUS * NET_CORD_MARGIN) {
          flight.netHit = true;
          flight.t = t;
          return flight;
        }
      }
    }
    if (v[1] < 0 && next[1] < BALL_RADIUS && p[1] >= BALL_RADIUS) {
      const s = (p[1] - BALL_RADIUS) / (p[1] - next[1]);
      const hx = p[0] + (next[0] - p[0]) * s;
      const hz = p[2] + (next[2] - p[2]) * s;
      if (Math.abs(hx) <= HALF_LENGTH && Math.abs(hz) <= HALF_WIDTH) {
        flight.bounces.push({ side: sideOfX(hx), pos: [hx, BALL_RADIUS, hz], t: t + s * dt });
        if (flight.bounces.length >= maxBounces) {
          flight.t = t;
          return flight;
        }
        v = [v[0] * TABLE_FRICTION, -v[1] * TABLE_RESTITUTION, v[2] * TABLE_FRICTION];
        next[1] = BALL_RADIUS + (1 - s) * v[1] * dt;
      }
    }
    p = next;
    t += dt;
    options.onSample?.(t, p, v, flight);
    if (p[1] < -0.05) break;
  }
  flight.t = t;
  return flight;
}

/* -------------------------------------- Aim assist -------------------------------------- */

const ASSIST_VH_STEPS = 14;
const ASSIST_VY_MIN = -1.5;
const ASSIST_VY_MAX = 6;
const ASSIST_VY_STEP = 0.25;
/** The assisted shot must clear the net by this much (center height above the net top). */
const ASSIST_NET_CLEARANCE = 0.03;
/** Keeps the assisted target away from the table edges. */
const ASSIST_EDGE_MARGIN = 0.12;

/**
 * Searches a launch velocity that is a legal shot (serve: own half first, then the opponent's;
 * rally: straight onto the opponent's half), clears the net and lands near the target.
 * Returns null when nothing works.
 */
function findAssistedShot(
  pos: Vec3,
  side: Side,
  heading: Vec3,
  target: Vec3,
  preferredSpeed: number,
  isServe: boolean,
): Vec3 | null {
  const opponent: Side = side === 0 ? 1 : 0;
  const minNetY = NET_HEIGHT + BALL_RADIUS + ASSIST_NET_CLEARANCE;
  let best: Vec3 | null = null;
  let bestCost = Infinity;
  for (let i = 0; i <= ASSIST_VH_STEPS; i++) {
    const vh = MIN_HIT_SPEED + ((MAX_HIT_SPEED - MIN_HIT_SPEED) * i) / ASSIST_VH_STEPS;
    for (let vy = ASSIST_VY_MIN; vy <= ASSIST_VY_MAX + 1e-9; vy += ASSIST_VY_STEP) {
      const vel: Vec3 = [heading[0] * vh, vy, heading[2] * vh];
      const flight = predictFlight(pos, vel, { maxT: 2.5, maxBounces: 2 });
      if (flight.netHit || flight.netY === null || flight.netY < minNetY) continue;
      const landing = isServe ? flight.bounces[1] : flight.bounces[0];
      if (!landing || landing.side !== opponent) continue;
      if (isServe && flight.bounces[0]?.side !== side) continue;
      const cost =
        Math.abs(landing.pos[0] - target[0]) +
        0.6 * Math.abs(landing.pos[2] - target[2]) +
        0.08 * Math.abs(vh - preferredSpeed);
      if (cost < bestCost) {
        bestCost = cost;
        best = vel;
      }
    }
  }
  return best;
}

/**
 * Blends the physical outgoing velocity with an assisted shot. The lateral choice comes from
 * the raw velocity (i.e. from where the paddle face points), the assist only fixes depth and
 * height. Not applied when the face points away from the opponent.
 */
export function applyAimAssist(
  pos: Vec3,
  raw: Vec3,
  normal: Vec3,
  side: Side,
  isServe: boolean,
): Vec3 {
  const dir = side === 0 ? 1 : -1;
  const facing = normal[0] * dir;
  if (facing <= 0.1) return raw;
  const weight = isServe ? SERVE_AIM_ASSIST : AIM_ASSIST * Math.min(1, (facing - 0.1) / 0.4);
  if (weight <= 0) return raw;

  const targetX = dir * ASSIST_TARGET_DEPTH * HALF_LENGTH;
  const slope = raw[0] * dir > 0.5 ? raw[2] / (raw[0] * dir) : normal[2] / facing;
  const targetZ = clamp(
    pos[2] + slope * (targetX - pos[0]) * dir,
    -(HALF_WIDTH - ASSIST_EDGE_MARGIN),
    HALF_WIDTH - ASSIST_EDGE_MARGIN,
  );
  const heading = normalize([targetX - pos[0], 0, targetZ - pos[2]]);
  const preferred = clamp(Math.hypot(raw[0], raw[2]), MIN_HIT_SPEED, MAX_HIT_SPEED);
  const shot = findAssistedShot(pos, side, heading, [targetX, 0, targetZ], preferred, isServe);
  if (!shot) return raw;
  // Keep as much of the player's own shot as possible, but never hand out a fault the
  // assist could have prevented: raise the blend until the shot is legal.
  for (let w = weight; w < 1; w += 0.15) {
    const mixed = lerpVec(raw, shot, w);
    if (isLegalShot(pos, mixed, side, isServe)) return mixed;
  }
  return shot;
}

/** Does a free ball launched like this clear the net and bounce where the rules want it? */
function isLegalShot(pos: Vec3, vel: Vec3, side: Side, isServe: boolean): boolean {
  const opponent: Side = side === 0 ? 1 : 0;
  const flight = predictFlight(pos, vel, { maxT: 2.5, maxBounces: 2 });
  if (flight.netHit || flight.netY === null || flight.netY < NET_HEIGHT + BALL_RADIUS) return false;
  const first = flight.bounces[0];
  if (!isServe) return first?.side === opponent;
  return first?.side === side && flight.bounces[1]?.side === opponent;
}

/* ------------------------------------ Paddle contact ------------------------------------ */

function poseAt(paddle: PaddleState, u: number): PaddlePose {
  return {
    pos: lerpVec(paddle.prevPose.pos, paddle.pose.pos, u),
    quat: quatSlerp(paddle.prevPose.quat, paddle.pose.quat, u),
  };
}

interface Contact {
  /** Fraction of the remaining segment at which the ball touches the blade. */
  s: number;
}

/**
 * Swept test of the ball segment `p0 -> p1` (the part of the step from fraction `u` to 1)
 * against the blade disc. Solved in the paddle frame: the signed distance of the ball to the
 * blade plane must cross BALL_RADIUS from the face side, and the contact point must lie
 * inside the disc.
 */
function paddleContact(paddle: PaddleState, p0: Vec3, p1: Vec3, u: number): Contact | null {
  const pose0 = poseAt(paddle, u);
  const pose1 = paddle.pose;
  const n0 = paddleNormal(pose0.quat);
  const n1 = paddleNormal(pose1.quat);
  const d0 = dot(sub(p0, pose0.pos), n0);
  const d1 = dot(sub(p1, pose1.pos), n1);
  let s: number;
  if (d0 > BALL_RADIUS) {
    if (d1 > BALL_RADIUS) return null;
    s = (d0 - BALL_RADIUS) / (d0 - d1);
  } else if (d0 >= -PADDLE_THICKNESS && d1 < d0 - 1e-9) {
    s = 0;
  } else {
    return null;
  }
  const uc = u + s * (1 - u);
  const poseC = poseAt(paddle, uc);
  const nC = paddleNormal(poseC.quat);
  const rel = sub(lerpVec(p0, p1, s), poseC.pos);
  const radial = sub(rel, scale(nC, dot(rel, nC)));
  if (length(radial) > PADDLE_RADIUS + BALL_RADIUS) return null;
  return { s };
}

/* ------------------------------------- Ball stepping ------------------------------------- */

type Event =
  | { kind: "paddle"; s: number; side: Side }
  | { kind: "net"; s: number }
  | { kind: "table"; s: number };

function findEvent(state: State, p0: Vec3, p1: Vec3, u: number, hooks: PhysicsHooks): Event | null {
  const live = isLive(state);
  const found: Event[] = [];
  const consider = (event: Event): void => void found.push(event);

  if (live) {
    const nowMs = state.simTime * 1000;
    for (const side of [0, 1] as const) {
      const paddle = state.paddles[side];
      if (paddle.lastHitAt !== null && nowMs - paddle.lastHitAt < HIT_COOLDOWN_MS) continue;
      if (hooks.canHit && !hooks.canHit(side)) continue;
      const contact = paddleContact(paddle, p0, p1, u);
      if (contact) consider({ kind: "paddle", s: contact.s, side });
    }
    if (p0[0] * p1[0] < 0) {
      const s = -p0[0] / (p1[0] - p0[0]);
      const y = p0[1] + (p1[1] - p0[1]) * s;
      const z = p0[2] + (p1[2] - p0[2]) * s;
      if (
        Math.abs(z) <= HALF_WIDTH + NET_OVERHANG &&
        y > 0 &&
        y < NET_HEIGHT + BALL_RADIUS * NET_CORD_MARGIN
      ) {
        consider({ kind: "net", s });
      }
    }
  }

  if (state.ball.vel[1] < 0 && p1[1] < BALL_RADIUS && p0[1] >= BALL_RADIUS) {
    const s = (p0[1] - BALL_RADIUS) / (p0[1] - p1[1]);
    const x = p0[0] + (p1[0] - p0[0]) * s;
    const z = p0[2] + (p1[2] - p0[2]) * s;
    if (Math.abs(x) <= HALF_LENGTH && Math.abs(z) <= HALF_WIDTH) consider({ kind: "table", s });
  }
  return found.reduce<Event | null>((best, e) => (best === null || e.s < best.s ? e : best), null);
}

function hitBall(
  state: State,
  side: Side,
  p0: Vec3,
  p1: Vec3,
  u: number,
  s: number,
  hooks: PhysicsHooks,
): void {
  const ball = state.ball;
  const paddle = state.paddles[side];
  const uc = u + s * (1 - u);
  const pose = poseAt(paddle, uc);
  const normal = paddleNormal(pose.quat);
  const contact = lerpVec(p0, p1, s);

  const relVel = sub(ball.vel, paddle.vel);
  const approach = dot(relVel, normal);
  if (approach >= 0) {
    // The blade is not moving into the ball (e.g. the ball is leaving): no hit.
    ball.pos = contact;
    return;
  }
  const reflected = sub(relVel, scale(normal, (1 + PADDLE_RESTITUTION) * approach));
  const raw = add(reflected, scale(paddle.vel, PADDLE_VELOCITY_TRANSFER));
  const wasServe = state.phase === "toss";
  let out = applyAimAssist(contact, raw, normal, side, wasServe);
  let speed = length(out);
  if (speed < 1e-6) {
    out = scale(normal, MIN_HIT_SPEED);
    speed = MIN_HIT_SPEED;
  }
  const clamped = clamp(speed, MIN_HIT_SPEED, MAX_HIT_SPEED);
  out = scale(out, clamped / speed);

  const distance = dot(sub(contact, pose.pos), normal);
  ball.pos = add(contact, scale(normal, Math.max(0, BALL_RADIUS - distance) + 0.002));
  ball.vel = out;
  paddle.lastHitAt = state.simTime * 1000;
  hooks.onHit?.(side, clamped);
}

function bounceOnTable(state: State, hooks: PhysicsHooks): void {
  const ball = state.ball;
  ball.pos[1] = BALL_RADIUS;
  ball.vel = [
    ball.vel[0] * TABLE_FRICTION,
    -ball.vel[1] * TABLE_RESTITUTION,
    ball.vel[2] * TABLE_FRICTION,
  ];
  if (isLive(state)) hooks.onBounce?.(sideOfX(ball.pos[0]));
}

function bounceOnNet(state: State, from: 1 | -1, hooks: PhysicsHooks): void {
  const ball = state.ball;
  ball.pos[0] = from * 0.002;
  ball.vel = [-ball.vel[0] * NET_RESTITUTION, ball.vel[1] * 0.5, ball.vel[2] * 0.5];
  hooks.onNet?.();
}

function stepBall(state: State, hooks: PhysicsHooks): void {
  const ball = state.ball;
  const drag = 1 - AIR_DRAG * PHYSICS_DT;
  ball.vel = [ball.vel[0] * drag, (ball.vel[1] - GRAVITY * PHYSICS_DT) * drag, ball.vel[2] * drag];

  let u = 0;
  for (let iteration = 0; iteration < 4 && u < 1; iteration++) {
    const left = (1 - u) * PHYSICS_DT;
    const p0 = ball.pos;
    const p1 = add(p0, scale(ball.vel, left));
    const event = findEvent(state, p0, p1, u, hooks);
    if (!event) {
      ball.pos = p1;
      return;
    }
    const at = lerpVec(p0, p1, event.s);
    if (event.kind === "paddle") {
      hitBall(state, event.side, p0, p1, u, event.s, hooks);
    } else if (event.kind === "net") {
      ball.pos = at;
      bounceOnNet(state, p0[0] < 0 ? -1 : 1, hooks);
    } else {
      ball.pos = at;
      bounceOnTable(state, hooks);
    }
    u += event.s * (1 - u);
    // A tiny nudge keeps a bounce from being found again at s = 0.
    if (event.kind === "table") ball.pos[1] = BALL_RADIUS + 1e-6;
  }
  ball.pos = add(ball.pos, scale(ball.vel, (1 - u) * PHYSICS_DT));
}

function ballTrack(state: State): { pos: Vec3; vel: Vec3; lastHitBy: Side | null } | null {
  return isLive(state)
    ? { pos: state.ball.pos, vel: state.ball.vel, lastHitBy: state.ball.lastHitBy }
    : null;
}

/** One fixed physics step. */
export function physicsStep(state: State, hooks: PhysicsHooks = {}): void {
  state.simTime += PHYSICS_DT;
  state.steps += 1;
  const track = ballTrack(state);
  for (const side of [0, 1] as const) {
    updatePaddle(
      state.paddles[side],
      side,
      track && isBallForSide(track, side) ? track : null,
      PHYSICS_DT,
    );
  }
  if (isLive(state)) stepBall(state, hooks);
  else if (state.phase === "point" && state.ball.pos[1] > FREE_FALL_FLOOR) stepBall(state, {});
  hooks.afterStep?.();
}

/**
 * Advances the world by `dtSeconds` of real time in fixed steps (at most MAX_FRAME_TIME per
 * call, the leftover stays in `state.accumulator`). Returns how many steps ran.
 */
export function stepWorld(state: State, dtSeconds: number, hooks: PhysicsHooks = {}): number {
  state.accumulator += clamp(dtSeconds, 0, MAX_FRAME_TIME);
  let steps = 0;
  while (state.accumulator >= PHYSICS_DT - 1e-9) {
    state.accumulator = Math.max(0, state.accumulator - PHYSICS_DT);
    physicsStep(state, hooks);
    steps += 1;
  }
  return steps;
}
