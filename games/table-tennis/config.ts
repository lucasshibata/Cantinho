/**
 * ALL tunable numbers of the table tennis game: dimensions, physics, paddle mapping
 * (sensitivity), assists, rules timing and network cadence. Imported by server, host and
 * controller. Units: meters, seconds, m/s, radians, unless the name says `_MS`.
 */

/* ------------------------------ Dimensions (real table) ------------------------------ */
export const TABLE_LENGTH = 2.74;
/** Wider than the official 1.525 m on purpose (easier to keep the ball on the table). */
export const TABLE_WIDTH = 2;
export const NET_HEIGHT = 0.1525;
/** The net overhangs the table by this much on each side (official 15.25 cm). */
export const NET_OVERHANG = 0.1525;
/** Height of the table surface above the floor (only for drawing the legs). */
export const TABLE_HEIGHT = 0.76;
export const BALL_RADIUS = 0.02;
/** Blade radius. Bigger than a real paddle (~0.075) on purpose: an assist for sensor play. */
export const PADDLE_RADIUS = 0.11;
export const PADDLE_THICKNESS = 0.012;
export const HANDLE_LENGTH = 0.1;

/* ------------------------------------- Physics ------------------------------------- */
/** Fixed simulation step (120 Hz), independent of the server tick rate. */
export const PHYSICS_DT = 1 / 120;
/** Never simulate more than this per tick (a stalled server must not teleport the ball). */
export const MAX_FRAME_TIME = 0.1;
export const GRAVITY = 9.81;
/** Bounce on the table: vertical restitution and horizontal friction (speed kept). */
export const TABLE_RESTITUTION = 0.9;
export const TABLE_FRICTION = 0.97;
/** Bounce off the net (it mostly kills the ball). */
export const NET_RESTITUTION = 0.25;
/** Light air drag (per second, fraction of speed lost). */
export const AIR_DRAG = 0.05;
/** Ball speed limits after a hit. */
export const MIN_HIT_SPEED = 0.5;
export const MAX_HIT_SPEED = 8;
/** Restitution of the ball against the paddle (relative velocity along the normal). */
export const PADDLE_RESTITUTION = 0.75;
/** How much of the paddle velocity goes into the ball. */
export const PADDLE_VELOCITY_TRANSFER = 1;
/** A paddle can hit again only after this (avoids double hits in one contact). */
export const HIT_COOLDOWN_MS = 250;
/** Quality thresholds of a hit (outgoing ball speed, m/s) for sounds/vibration. */
export const HIT_GOOD_SPEED = 5;
export const HIT_SMASH_SPEED = 8;

/* ----------------------------- Paddle mapping (sensitivity) ----------------------------- */
/** Slerp/low-pass factor per physics step towards the phone orientation (0..1, 1 = no smoothing). */
export const ORIENTATION_SMOOTHING = 0.5;
/*
 * The paddle follows the TOP OF THE PHONE (its "tip"). Calibration = phone upright, screen
 * facing the player, in front of the body: that is the center of the table. Twisting the phone
 * around its own length does nothing; only where the tip leans/points matters.
 */
/** Sideways lean of the tip (degrees from the calibration) that puts the paddle at PADDLE_MAX_LATERAL. */
export const LATERAL_FULL_TILT_DEG = 42;
/** Small leans below this are ignored (keeps the paddle still at the center). */
export const LATERAL_DEADZONE_DEG = 2;
/** Forward push of the paddle (m) when the tip points straight ahead (the swing). */
export const SWING_FORWARD_REACH = 0.3;
/** Blade speed (m/s) per rad/s of the tip going forward: a fast swing hits hard. */
export const SWING_ARM = 0.4;
/** How much the sideways lean also turns the face to aim (0 = face always to the net). */
export const FACE_AIM_FROM_TILT = 0.35;
/** Face opened upwards at rest (degrees), and how much a forward swing closes it (0..1). */
export const FACE_LOFT_DEG = 0;
export const FACE_CLOSE_ON_SWING = 0;
/**
 * Twisting the phone around its length turns the paddle around its handle ON SCREEN (play with
 * the racket sideways, or the backhand when the screen turns away). 1 = follows the phone fully,
 * 0 = never turns. Visual only: the hitting face keeps facing the net, so the grip is free.
 */
export const PADDLE_TWIST_FOLLOW = 1;
/** Neutral paddle position: distance behind the table end, and height above the table. */
export const PADDLE_HOME_BEHIND_END = 0.25;
export const PADDLE_HOME_HEIGHT = 0.2;
/** Limits of the paddle center relative to the table end (own side only). */
export const PADDLE_MAX_LATERAL = 1.0;
/** Most the paddle can reach over the table (towards the net) and back from the end. */
export const PADDLE_MAX_OVER_TABLE = 0.5;
export const PADDLE_MAX_BEHIND_END = 0.9;
/** Paddle height follows the incoming ball (assist: the phone gives no height). */
export const AUTO_HEIGHT = true;
export const PADDLE_MIN_HEIGHT = 0.05;
export const PADDLE_MAX_HEIGHT = 0.6;
/** Converts phone linear acceleration (m/s^2) into extra blade speed along its face normal. */
export const ACCEL_TO_SWING = 0.12;
/** Phone acceleration fades by this factor per physics step when no new sample comes. */
export const ACCEL_DECAY = 0.85;

/* -------------------------------------- Assists -------------------------------------- */
/**
 * 0..1: blends the outgoing ball velocity towards a shot that clears the net and lands on the
 * opponent's side (0 = pure physics). Keeps rallies alive with noisy sensors.
 */
export const AIM_ASSIST = 0.55;
/** Where the assisted shot aims, as a fraction of the opponent's half length from the net. */
export const ASSIST_TARGET_DEPTH = 0.65;

/* ---------------------------------------- Rules ---------------------------------------- */
export const POINTS_TO_WIN = 11;
export const WIN_BY = 2;
/** The serve changes every this many points. */
export const SERVES_PER_TURN = 2;
export const READY_MS = 3_000;
/** Result shown after a point before the next serve. */
export const POINT_PAUSE_MS = 1_500;
/** Countdown after a paused match resumes. */
export const RESUME_MS = 2_000;
/** Time the scoreboard waits after the match ends. */
export const FINAL_MS = 8_000;
/** If the server never taps, the ball is tossed automatically. */
export const SERVE_TIMEOUT_MS = 10_000;
/** The toss goes up this fast, from this far in front of the paddle. */
export const TOSS_SPEED = 2.2;
export const TOSS_FORWARD = 0.12;
/** Toss lost (point to the receiver) if the ball falls this low without being hit. */
export const TOSS_MISS_HEIGHT = -0.05;
/** Scores added to the room totals. */
export const POINT_SCORE = 2;
export const WIN_BONUS = 30;

/* ---------------------------------------- Network ---------------------------------------- */
/** Server tick rate (runtime). Physics runs at 1 / PHYSICS_DT inside each tick. */
export const TICK_RATE = 60;
/** Views are pushed every this many ticks (60 / 2 = 30 Hz). */
export const SYNC_EVERY_TICKS = 2;
/** Phone pose send rate. Must stay below MAX_CLIENT_MESSAGES_PER_SECOND (120). */
export const POSE_SEND_HZ = 60;
/** Host renders this far in the past to interpolate between two views. */
export const INTERPOLATION_DELAY = 0.07;

/* ---------------------------- Additions by the server rewrite ---------------------------- */
/** Aim assist of the serve hit (1 = always a legal serve: own half first, then the opponent's). */
export const SERVE_AIM_ASSIST = 1;
