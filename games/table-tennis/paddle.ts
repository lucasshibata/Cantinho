/**
 * Phone -> paddle mapping (pure). This is the heart of the controls.
 *
 * FRAMES (see types.ts):
 * - Phone (W3C device frame): x right of the screen, y towards the top of the screen, z out of
 *   the screen. NEUTRAL = phone upright, screen facing the player, top up, aimed at the table.
 *   The phone sends `q`: its rotation RELATIVE to the neutral pose, expressed in the neutral
 *   phone's own axes, i.e. `current = neutral * q` (q = conj(neutral) * current).
 * - Paddle (local): face normal +X (towards the net), handle -Y, blade in the YZ plane.
 *   Side 0's neutral paddle is the identity quaternion; side 1 is turned 180 degrees around Y.
 *
 * The paddle follows the TOP OF THE PHONE (its "tip"), not the full phone rotation: whatever the
 * grip, when someone swings, the top of the phone ends up pointing ahead of them, so the tip is
 * the stable thing to read. Twisting the phone around its own length is ignored.
 *
 * TIP: `tipLocal(q)` is the direction of the phone's +y axis in the side's own frame (side 0
 * axes: +X towards the net, +Y up, +Z the player's right). The neutral phone axes map to it as
 * device x -> +Z, device y -> +Y, device z (out of the screen, towards the player) -> -X.
 * From the tip we read two angles:
 * - lateral = asin(tip.z): how much the tip leans to the right (+) or left (-). It does not
 *   depend on the forward tilt, so swinging does not drag the paddle sideways.
 * - forward = atan2(tip.x, tip.y): 0 upright (calibration), +90 degrees pointing at the table.
 *
 * POSITION (the phone gives none): lateral lean -> sideways, LATERAL_FULL_TILT_DEG reaches
 * PADDLE_MAX_LATERAL (with a small dead zone so the center is steady). Forward angle -> a short
 * push towards the net (SWING_FORWARD_REACH), like a real stroke. Height is NOT from the phone:
 * with AUTO_HEIGHT it follows the ball that is on/coming to this side.
 *
 * FACE: built from the angles, not copied from the phone: it faces the net, opened by
 * FACE_LOFT_DEG, turned a little towards the lean (FACE_AIM_FROM_TILT, to aim) and closed a bit
 * during the swing. The blade is drawn leaning like the phone (roll around the face normal,
 * which does not change where the ball goes).
 *
 * VELOCITY (used by the ball collision): motion of the blade center + the tip's forward angular
 * speed * SWING_ARM along the face (a fast swing hits hard) + the phone's acceleration along
 * the face (ACCEL_TO_SWING), when the phone sends it.
 */
import {
  ACCEL_DECAY,
  ACCEL_TO_SWING,
  AUTO_HEIGHT,
  FACE_AIM_FROM_TILT,
  FACE_CLOSE_ON_SWING,
  FACE_LOFT_DEG,
  LATERAL_DEADZONE_DEG,
  LATERAL_FULL_TILT_DEG,
  ORIENTATION_SMOOTHING,
  PADDLE_HOME_BEHIND_END,
  PADDLE_HOME_HEIGHT,
  PADDLE_MAX_BEHIND_END,
  PADDLE_MAX_HEIGHT,
  PADDLE_MAX_LATERAL,
  PADDLE_MAX_OVER_TABLE,
  PADDLE_MIN_HEIGHT,
  PADDLE_TWIST_FOLLOW,
  SWING_ARM,
  SWING_FORWARD_REACH,
  TABLE_LENGTH,
} from "./config";
import {
  QUAT_IDENTITY,
  add,
  clamp,
  length,
  lerpVec,
  quatFromAxisAngle,
  quatMul,
  quatNormalize,
  quatRotate,
  quatSlerp,
  scale,
} from "./math";
import type { PaddlePose, PaddleState, Quat, Side, Vec3 } from "./types";

/** Fraction of the height error closed per physics step when following the ball. */
const HEIGHT_EASE = 0.2;
/** Low-pass factor of the blade velocity per physics step (1 = none). */
const VELOCITY_SMOOTHING = 0.4;
const DEG = Math.PI / 180;
/** Forward angle limits: tilting back pulls the paddle back a little, never more. */
const FORWARD_MIN = -45 * DEG;
const FORWARD_MAX = 90 * DEG;
/** Limits of the extra speed given by the phone acceleration (m/s). */
const SWING_MIN = -4;
const SWING_MAX = 12;
/** No blade is faster than this (guards against glitches such as recalibration jumps). */
const MAX_PADDLE_SPEED = 20;

const UP: Vec3 = [0, 1, 0];

/** Change of basis phone axes -> paddle axes: -90 degrees around Y. */
export const PHONE_TO_PADDLE: Quat = quatFromAxisAngle(UP, -Math.PI / 2);

/** World rotation of the neutral paddle of a side. */
export function baseQuat(side: Side): Quat {
  return side === 0 ? QUAT_IDENTITY : quatFromAxisAngle(UP, Math.PI);
}

/** Converts a position in the side's own frame (side 0 coordinates) to world coordinates. */
export function localToWorld(side: Side, local: Vec3): Vec3 {
  return side === 0 ? local : [-local[0], local[1], -local[2]];
}

/** Direction of the phone's top in the side's own frame (side 0 axes), for a relative quaternion. */
export function tipLocal(relative: Quat): Vec3 {
  const [px, py, pz] = quatRotate(quatNormalize(relative), UP);
  return [-pz, py, px];
}

export interface TipAngles {
  /** Radians, + = tip leaning to the player's right. */
  lateral: number;
  /** Radians, 0 = upright, + = tip pointing ahead (towards the table), clamped. */
  forward: number;
}

export function tipAngles(relative: Quat): TipAngles {
  const [x, y, z] = tipLocal(relative);
  return {
    lateral: Math.asin(clamp(z, -1, 1)),
    forward: clamp(Math.atan2(x, y), FORWARD_MIN, FORWARD_MAX),
  };
}

/** Lean (radians) -> sideways offset (m), with the dead zone; side-local, + = player's right. */
export function lateralOffset(lean: number): number {
  const dead = LATERAL_DEADZONE_DEG * DEG;
  const full = LATERAL_FULL_TILT_DEG * DEG;
  const effective = Math.sign(lean) * Math.max(0, Math.abs(lean) - dead);
  return clamp(
    (effective / (full - dead)) * PADDLE_MAX_LATERAL,
    -PADDLE_MAX_LATERAL,
    PADDLE_MAX_LATERAL,
  );
}

/** Forward angle (radians) -> push towards the net (m); tilting back pulls back up to half. */
export function forwardOffset(forward: number): number {
  return (clamp(forward, FORWARD_MIN, FORWARD_MAX) / FORWARD_MAX) * SWING_FORWARD_REACH;
}

/** Phone rotation relative to neutral -> world rotation of the paddle (see "FACE" above). */
export function phoneToPaddleQuat(side: Side, relative: Quat): Quat {
  const { lateral, forward } = tipAngles(relative);
  // Turning about -Y points the normal (+X) to +Z: the player's right.
  const aim = quatFromAxisAngle(UP, -lateral * FACE_AIM_FROM_TILT);
  // Turning about +Z lifts the normal: an open face.
  const loft = quatFromAxisAngle(
    [0, 0, 1],
    FACE_LOFT_DEG * DEG - Math.max(0, forward) * FACE_CLOSE_ON_SWING,
  );
  // Turning about +X (the normal) leans the blade's top to +Z, like the phone.
  const lean = quatFromAxisAngle([1, 0, 0], lateral);
  return quatMul(baseQuat(side), quatMul(quatMul(aim, loft), lean));
}

/** World direction of the hitting face. */
export function paddleNormal(quat: Quat): Vec3 {
  return quatRotate(quat, [1, 0, 0]);
}

/** Paddle position at rest (side 0 frame is mirrored for side 1). */
export function homePosition(side: Side): Vec3 {
  return localToWorld(side, [-(TABLE_LENGTH / 2 + PADDLE_HOME_BEHIND_END), PADDLE_HOME_HEIGHT, 0]);
}

export function homePose(side: Side): PaddlePose {
  return { pos: homePosition(side), quat: phoneToPaddleQuat(side, QUAT_IDENTITY) };
}

function copyPose(pose: PaddlePose): PaddlePose {
  return { pos: [...pose.pos], quat: [...pose.quat] };
}

export function createPaddleState(side: Side): PaddleState {
  return {
    pose: homePose(side),
    prevPose: homePose(side),
    vel: [0, 0, 0],
    targetQuat: [...QUAT_IDENTITY],
    phoneQuat: [...QUAT_IDENTITY],
    forwardAngle: 0,
    twist: 0,
    accel: [0, 0, 0],
    lastInputT: null,
    lastHitAt: null,
  };
}

/** New neutral pose stored by the phone: snap back to the neutral paddle, no smoothing memory. */
export function resetPaddle(paddle: PaddleState, side: Side): void {
  paddle.pose = homePose(side);
  paddle.prevPose = homePose(side);
  paddle.vel = [0, 0, 0];
  paddle.targetQuat = [...QUAT_IDENTITY];
  paddle.phoneQuat = [...QUAT_IDENTITY];
  paddle.forwardAngle = 0;
  paddle.twist = 0;
  paddle.accel = [0, 0, 0];
  paddle.lastInputT = null;
}

/** What the paddle needs to know about the ball to follow its height. */
export interface BallTrack {
  pos: Vec3;
  vel: Vec3;
  lastHitBy: Side | null;
}

/** Is this ball on this side's half or flying to it, and not hit last by this side? */
export function isBallForSide(ball: BallTrack, side: Side): boolean {
  if (ball.lastHitBy === side) return false;
  const own = side === 0 ? -1 : 1;
  return ball.pos[0] * own > 0 || ball.vel[0] * own > 0;
}

/**
 * Twist of the phone around its own length (its +y axis), in radians (-PI..PI): the "twist" part
 * of a swing-twist decomposition, so leaning or swinging the tip does not change it.
 * + = counter-clockwise seen from the top of the phone.
 */
export function twistAngle(relative: Quat): number {
  const [, y, , w] = quatNormalize(relative);
  if (Math.abs(y) < 1e-9 && Math.abs(w) < 1e-9) return 0;
  let angle = 2 * Math.atan2(y, w);
  if (angle > Math.PI) angle -= 2 * Math.PI;
  if (angle <= -Math.PI) angle += 2 * Math.PI;
  return angle;
}

/**
 * Pose drawn on the TV: the physical pose turned around the handle (local +Y) by the twist.
 * The physics never uses it.
 */
export function displayPose(paddle: PaddleState): PaddlePose {
  return {
    pos: paddle.pose.pos,
    quat: quatMul(paddle.pose.quat, quatFromAxisAngle(UP, paddle.twist)),
  };
}

/** Position of the paddle for a (smoothed) RELATIVE phone quaternion; `height` is kept as given. */
export function positionFor(side: Side, relative: Quat, height: number): Vec3 {
  const { lateral, forward } = tipAngles(relative);
  const end = -TABLE_LENGTH / 2;
  const x = end - PADDLE_HOME_BEHIND_END + forwardOffset(forward);
  return localToWorld(side, [
    clamp(x, end - PADDLE_MAX_BEHIND_END, end + PADDLE_MAX_OVER_TABLE),
    height,
    lateralOffset(lateral),
  ]);
}

/** Stores a new phone sample (quaternion is re-normalized, acceleration replaces the old one). */
export function setPoseTarget(paddle: PaddleState, q: Quat, a: Vec3 | null): void {
  paddle.targetQuat = quatNormalize(q);
  paddle.accel = a ? [...a] : [0, 0, 0];
}

/**
 * One physics step of a paddle: smooths the orientation, derives the position, follows the
 * ball height and measures the blade velocity. Keeps the previous pose for the swept collision.
 */
export function updatePaddle(
  paddle: PaddleState,
  side: Side,
  ball: BallTrack | null,
  dt: number,
): void {
  paddle.prevPose = copyPose(paddle.pose);

  // Low-pass on the phone orientation itself (slerp), then everything is derived from it.
  const phone = quatSlerp(paddle.phoneQuat, paddle.targetQuat, ORIENTATION_SMOOTHING);
  paddle.phoneQuat = phone;
  const quat = phoneToPaddleQuat(side, phone);
  paddle.twist = twistAngle(phone) * PADDLE_TWIST_FOLLOW;

  let height = paddle.pose.pos[1];
  const wanted =
    AUTO_HEIGHT && ball && isBallForSide(ball, side)
      ? clamp(ball.pos[1], PADDLE_MIN_HEIGHT, PADDLE_MAX_HEIGHT)
      : PADDLE_HOME_HEIGHT;
  height += (wanted - height) * HEIGHT_EASE;

  const pos = positionFor(side, phone, height);
  paddle.pose = { pos, quat };

  // Velocity: horizontal motion of the center (height following the ball is not a swing).
  const planar: Vec3 = [
    (pos[0] - paddle.prevPose.pos[0]) / dt,
    0,
    (pos[2] - paddle.prevPose.pos[2]) / dt,
  ];
  // Swing: the tip going forward fast (any grip), plus the phone pushed forward (-z), along the face.
  const forward = tipAngles(phone).forward;
  const tipSpeed = Math.max(0, (forward - paddle.forwardAngle) / dt);
  paddle.forwardAngle = forward;
  const swing = clamp(
    tipSpeed * SWING_ARM - paddle.accel[2] * ACCEL_TO_SWING,
    SWING_MIN,
    SWING_MAX,
  );
  const normal = paddleNormal(quat);
  const wanted3 = add(planar, scale(normal, swing));
  let vel = lerpVec(paddle.vel, wanted3, VELOCITY_SMOOTHING);
  const speed = length(vel);
  if (speed > MAX_PADDLE_SPEED) vel = scale(vel, MAX_PADDLE_SPEED / speed);
  paddle.vel = vel;

  paddle.accel = scale(paddle.accel, ACCEL_DECAY);
}
