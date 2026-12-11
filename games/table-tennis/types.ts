/**
 * Shared types of the 3D table tennis game. Safe to import (type-only) from host and controller.
 *
 * WORLD FRAME (meters, right-handed, same on server and host):
 * - Origin at the center of the table surface. `y` is up (table surface at y = 0).
 * - `x` runs along the table length: side 0 plays at the x < 0 end (x = -TABLE_LENGTH / 2),
 *   side 1 at the x > 0 end. The net is the plane x = 0.
 * - `z` runs across the table (-TABLE_WIDTH / 2 .. TABLE_WIDTH / 2).
 *
 * PADDLE FRAME: a paddle pose is a world position (center of the blade) plus a world quaternion.
 * In the paddle's local frame the hitting face normal is +X, the handle points to -Y and the
 * blade lies in the local YZ plane. So the identity quaternion is side 0's neutral pose (face
 * towards the net, handle down); side 1's neutral pose is a 180 degree turn around world +Y.
 *
 * PHONE FRAME (W3C device frame): x to the right of the screen, y towards the top of the screen,
 * z out of the screen. The NEUTRAL pose (captured on "Começar"/"Recalibrar") is the phone held
 * upright like a racket handle, screen facing the player, top pointing up, aimed at the table.
 */

/** Table end: 0 = x < 0, 1 = x > 0. */
export type Side = 0 | 1;

/** Plain tuples keep the views JSON-friendly. */
export type Vec3 = [number, number, number];
/** Quaternion as [x, y, z, w]. */
export type Quat = [number, number, number, number];

/**
 * - ready: countdown before the first serve.
 * - serving: waiting for the server's tap (`serve` input).
 * - toss: the ball was tossed up in front of the server's paddle; they must hit it.
 * - rally: ball in play.
 * - point: point decided, short pause (POINT_PAUSE_MS) showing the result.
 * - paused: a human participant dropped; resumes (with a short countdown) when they return.
 * - final: match over; the room goes to the scoreboard after FINAL_MS.
 */
export type Phase = "ready" | "serving" | "toss" | "rally" | "point" | "paused" | "final";

/**
 * Inputs from the phone (validated by `parseInput`).
 * - pose: sent ~60 times per second. `q` is the phone rotation RELATIVE to the calibration
 *   (neutral) pose, in the phone frame (unit quaternion, re-normalized by the server).
 *   `a` is the linear acceleration without gravity in m/s^2 (phone frame), when available.
 *   `t` is the phone's own monotonic clock in ms (`performance.now()`): used only to drop
 *   out-of-order packets and to measure the interval between samples, never compared with
 *   the server clock. Pose inputs are "quiet": they never trigger a view sync by themselves.
 * - serve: a tap on the phone (serve, or "tap to continue" outside a rally).
 * - recalibrate: the phone stored a new neutral pose; the server resets the paddle smoothing.
 */
export type Input =
  | { type: "pose"; q: Quat; a: Vec3 | null; t: number }
  | { type: "serve" }
  | { type: "recalibrate" };

/** Why a point ended (shown on the TV and on the phones). */
export type PointReason =
  | "double_bounce" // bounced twice on the receiver's side
  | "net" // hit the net and did not cross
  | "out" // left the table without a valid bounce
  | "missed" // receiver never touched it
  | "no_bounce" // hit the ball before it bounced on own side (volley)
  | "bad_serve" // serve did not bounce on own side and then on the other side
  | "toss_missed" // server did not hit the tossed ball
  | "walkover"; // opponent left the match

export interface PaddlePose {
  pos: Vec3;
  quat: Quat;
}

/** Ball bookkeeping used by the rules (who hit last, where it bounced). */
export interface BallState {
  pos: Vec3;
  vel: Vec3;
  /** Side that touched it last (the serve counts), null while it waits for the toss. */
  lastHitBy: Side | null;
  /** Bounces on each side since the last hit. */
  bounces: [number, number];
  /** True while the current flight is the serve (needs own side, then other side). */
  isServe: boolean;
}

/** Per-side paddle tracking, kept in the server state. */
export interface PaddleState {
  /** Smoothed pose used by the physics. */
  pose: PaddlePose;
  /** Pose at the start of the current physics step (for the swept collision). */
  prevPose: PaddlePose;
  /** Linear velocity of the blade center, m/s (smoothed). */
  vel: Vec3;
  /** Latest relative phone quaternion received (target of the slerp). */
  targetQuat: Quat;
  /** Smoothed relative phone quaternion (the paddle pose is derived from it). */
  phoneQuat: Quat;
  /** Forward angle of the phone's tip in the previous step (radians), for the swing speed. */
  forwardAngle: number;
  /** Twist of the phone around its length (radians, smoothed). Visual only (host view). */
  twist: number;
  /** Latest phone acceleration (m/s^2, phone frame), decays when no new sample arrives. */
  accel: Vec3;
  /** Phone timestamp of the last accepted pose (drops out-of-order packets). */
  lastInputT: number | null;
  /** Room clock of the last hit by this paddle (hit cooldown). */
  lastHitAt: number | null;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts/physics.ts. */
export interface State {
  phase: Phase;
  /** Phase before `paused` (to resume). */
  resumePhase: Phase | null;
  playerIds: [string, string];
  scores: [number, number];
  serverSide: Side;
  ball: BallState;
  paddles: [PaddleState, PaddleState];
  /** Leftover simulation time (seconds) for the fixed-step accumulator. */
  accumulator: number;
  /** Simulated seconds since the match started (monotonic; host uses it to interpolate). */
  simTime: number;
  /** Physics steps since start (used for the sync cadence). */
  steps: number;
  /** Hits in the current rally (serve included). */
  hits: number;
  /** Increments every new point; part of bot plan keys. */
  rallyId: number;
  /** Room clock time when the current timed phase ends (ready/toss/point/final/resume). */
  phaseEndsAt: number | null;
  winnerSide: Side | null;
  lastPointBy: Side | null;
  lastPointReason: PointReason | null;
}

export interface HostSide {
  playerId: string;
  score: number;
  paddle: PaddlePose;
  /** Is this side's player disconnected (match paused because of them)? */
  away: boolean;
}

/**
 * What the TV gets (~30 times per second). The host interpolates between consecutive views
 * using `simTime` (simulation seconds, NOT a wall-clock timestamp).
 */
export interface HostView {
  phase: Phase;
  simTime: number;
  remainingMs: number | null;
  pointsToWin: number;
  sides: [HostSide, HostSide];
  serverSide: Side;
  /** Ball position and velocity; null when there is no ball on screen. */
  ball: { pos: Vec3; vel: Vec3 } | null;
  hits: number;
  winnerSide: Side | null;
  lastPointBy: Side | null;
  lastPointReason: PointReason | null;
}

export type PlayerStatus = "spectator" | "playing" | "won" | "lost";

export interface PlayerView {
  phase: Phase;
  status: PlayerStatus;
  side: Side | null;
  myScore: number;
  oppScore: number;
  opponentId: string | null;
  pointsToWin: number;
  /** It is my turn to serve: a tap tosses the ball. */
  canServe: boolean;
  /** The ball is coming to my side. */
  incoming: boolean;
  hits: number;
  wonLastPoint: boolean | null;
  lastPointReason: PointReason | null;
  remainingMs: number | null;
  winnerId: string | null;
  /** The match is paused waiting for someone who dropped. */
  paused: boolean;
}

export type HitQuality = "weak" | "good" | "smash";

/** One-off events sent through `room.emit` (sounds, vibration, flashes). */
export type GameEvent =
  | { type: "hit"; side: Side; quality: HitQuality }
  | { type: "bounce"; side: Side }
  | { type: "net" }
  | { type: "toss"; side: Side }
  | { type: "point"; side: Side; reason: PointReason }
  | { type: "paused" }
  | { type: "resumed" }
  | { type: "game_over"; winnerSide: Side };

const EVENT_TYPES = new Set([
  "hit",
  "bounce",
  "net",
  "toss",
  "point",
  "paused",
  "resumed",
  "game_over",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
