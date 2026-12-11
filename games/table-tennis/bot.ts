import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  PADDLE_MAX_BEHIND_END,
  PADDLE_MAX_LATERAL,
  PADDLE_MAX_OVER_TABLE,
  PADDLE_HOME_BEHIND_END,
  LATERAL_DEADZONE_DEG,
  LATERAL_FULL_TILT_DEG,
  PADDLE_RADIUS,
  SWING_FORWARD_REACH,
  TABLE_LENGTH,
} from "./config";
import { clamp, quatConjugate, quatFromAxisAngle, quatMul } from "./math";
import { PHONE_TO_PADDLE } from "./paddle";
import { predictFlight } from "./physics";
import { otherSide, sideOf } from "./rules";
import type { Input, Quat, Side, State, Vec3 } from "./types";

/* ------------------------------------ Bot tuning ------------------------------------ */
/** Time the bot takes to serve once the ball is ready, in ms. */
export const BOT_SERVE_MIN_MS = 900;
export const BOT_SERVE_MAX_MS = 2_200;
/** Chance of missing a return on purpose (makes the bot beatable). */
export const BOT_MISS_RATE = 0.3;
/** Chance of fumbling the toss. */
export const BOT_TOSS_MISS_RATE = 0.08;
/** How far (m) a deliberate miss is aimed away from the ball. */
export const BOT_MISS_OFFSET = PADDLE_RADIUS + 0.12;
/** Random sideways aiming error (m, +/-) of a normal return. */
export const BOT_AIM_ERROR = 0.1;
/** Phone acceleration (m/s^2, along the face) simulated during the swing. */
export const BOT_SWING_ACCEL = 40;
/** The swing starts this many seconds before the ball arrives. */
export const BOT_SWING_LEAD = 0.2;
/** Before the swing the paddle waits this far behind the contact point (m). */
const WIND_UP = 0.2;
/** The bot reaches this far past the contact depth so the blade is moving into the ball (m). */
const FOLLOW_THROUGH = 0.05;
/** Contact depth: just behind the table end, in the bot's own frame. */
const HIT_DEPTH = -(TABLE_LENGTH / 2) - 0.05;
/** The toss is hit once the ball has started to fall. */
const TOSS_HIT_DELAY_FALLING = 0.0;

/** Mirror factor to work in side 0 coordinates (x and z flip for side 1). */
const mirror = (side: Side): number => (side === 0 ? 1 : -1);

/**
 * Inverse of the phone -> paddle mapping (paddle.ts): the RELATIVE phone quaternion whose tip
 * puts the paddle at the wanted side-local position (lx along the table, lz across).
 * The tip is leaned sideways (rotX, lateral) and then pointed forward (rotZ, forward) in the
 * side's frame, and brought back to phone axes with the change of basis.
 */
export function relativeQuatFor(lx: number, lz: number): Quat {
  const deg = Math.PI / 180;
  const end = -(TABLE_LENGTH / 2);
  const homeX = end - PADDLE_HOME_BEHIND_END;
  const x = clamp(lx, end - PADDLE_MAX_BEHIND_END, end + PADDLE_MAX_OVER_TABLE);
  const z = clamp(lz, -PADDLE_MAX_LATERAL, PADDLE_MAX_LATERAL);
  const dead = LATERAL_DEADZONE_DEG * deg;
  const effective = (z / PADDLE_MAX_LATERAL) * (LATERAL_FULL_TILT_DEG * deg - dead);
  const lateral = effective === 0 ? 0 : Math.sign(effective) * (Math.abs(effective) + dead);
  const forward = clamp(
    ((x - homeX) / SWING_FORWARD_REACH) * (Math.PI / 2),
    -Math.PI / 4,
    Math.PI / 2,
  );
  const local = quatMul(
    quatFromAxisAngle([0, 0, 1], -forward),
    quatFromAxisAngle([1, 0, 0], lateral),
  );
  return quatMul(quatMul(quatConjugate(PHONE_TO_PADDLE), local), PHONE_TO_PADDLE);
}

function poseInput(state: State, q: Quat, accelAlongFace: number): Input {
  const a: Vec3 | null = accelAlongFace === 0 ? null : [0, 0, -accelAlongFace];
  return { type: "pose", q, a, t: state.simTime * 1000 };
}

/** Plans are re-made every tick (the key changes), so the pose keeps tracking the ball. */
function tickKey(state: State, label: string): string {
  return `${label}:${state.rallyId}:${Math.floor(state.simTime * 60)}`;
}

function plan(state: State, label: string, input: Input): BotPlan<Input> {
  return { key: tickKey(state, label), delayMs: 0, input };
}

/** Pose that puts the paddle at its neutral position. */
function homePlan(state: State): BotPlan<Input> {
  return plan(state, "home", poseInput(state, [0, 0, 0, 1], 0));
}

/**
 * The bot sends the same `pose` inputs as a phone. It serves after a short pause, swings at the
 * toss, and during a rally predicts (ballistic + table bounce) where the ball will cross its
 * hitting plane after bouncing on its side, moves the paddle there and swings forward. Draws
 * (miss, aim error) are made once per hit with `rollOnce`. It only looks at the ball and
 * paddles, which are public.
 */
export function decideBot(
  state: State,
  botId: string,
  random: () => number,
): BotPlan<Input> | null {
  const side = sideOf(state, botId);
  if (side === null) return null;
  if (state.phase === "paused" || state.phase === "final") return null;

  if (state.phase === "serving" && state.serverSide === side) {
    const key = `serve:${state.rallyId}`;
    const t = rollOnce(state, `${botId}:${key}`, random);
    return {
      key,
      delayMs: between(BOT_SERVE_MIN_MS, BOT_SERVE_MAX_MS, t),
      input: { type: "serve" },
    };
  }
  if (state.phase === "toss" && state.serverSide === side)
    return tossPlan(state, botId, side, random);
  if (state.phase === "rally" && state.ball.lastHitBy === otherSide(side)) {
    return rallyPlan(state, botId, side, random);
  }
  return homePlan(state);
}

/** Swings at the tossed ball once it starts falling. */
function tossPlan(state: State, botId: string, side: Side, random: () => number): BotPlan<Input> {
  const m = mirror(side);
  const ball = state.ball;
  if (ball.vel[1] > TOSS_HIT_DELAY_FALLING) return homePlan(state);
  const miss = rollOnce(state, `${botId}:${state.rallyId}:toss`, random) < BOT_TOSS_MISS_RATE;
  const lx = m * ball.pos[0] + FOLLOW_THROUGH + (miss ? BOT_MISS_OFFSET : 0);
  const lz = m * ball.pos[2];
  return plan(state, "toss", poseInput(state, relativeQuatFor(lx, lz), BOT_SWING_ACCEL));
}

function rallyPlan(state: State, botId: string, side: Side, random: () => number): BotPlan<Input> {
  const m = mirror(side);
  const ball = state.ball;
  const hitKey = `${botId}:${state.rallyId}:${state.hits}`;
  const alreadyBounced = ball.bounces[side] >= 1;
  let contact: { t: number; z: number } | null = null;
  predictFlight(ball.pos, ball.vel, {
    maxT: 2.5,
    maxBounces: 3,
    onSample(t, pos, _vel, flight) {
      if (contact) return;
      const bounced = alreadyBounced || flight.bounces.some((b) => b.side === side);
      if (bounced && m * pos[0] <= HIT_DEPTH) contact = { t, z: m * pos[2] };
    },
  });
  if (!contact || m * ball.pos[0] > 0.3) return homePlan(state);

  const { t, z } = contact as { t: number; z: number };
  const miss = rollOnce(state, `${hitKey}:miss`, random) < BOT_MISS_RATE;
  const missSign = rollOnce(state, `${hitKey}:missSide`, random) < 0.5 ? -1 : 1;
  const error = between(-BOT_AIM_ERROR, BOT_AIM_ERROR, rollOnce(state, `${hitKey}:err`, random));
  const lz = z + error + (miss ? missSign * BOT_MISS_OFFSET : 0);
  const swinging = t <= BOT_SWING_LEAD;
  const lx = swinging ? HIT_DEPTH + FOLLOW_THROUGH : HIT_DEPTH - WIND_UP;
  return plan(
    state,
    "rally",
    poseInput(state, relativeQuatFor(lx, lz), swinging ? BOT_SWING_ACCEL : 0),
  );
}
