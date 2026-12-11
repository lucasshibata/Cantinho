import type { Quat } from "./types";

/*
 * Small quaternion helpers for the phone orientation. Everything stays in the W3C device
 * frame (x right of the screen, y towards the top, z out of the screen); nothing here applies
 * the screen-orientation or "camera looks out of the back" remaps that three.js adds.
 */

const DEG = Math.PI / 180;

/**
 * Where the TOP of the phone points, relative to the calibration (same reading as the server's
 * paddle.ts): this is what moves the paddle. Twisting the phone around its length is ignored.
 */
export interface Tilt {
  /** Degrees, + = top leaning to the player's right (paddle goes right). */
  lateral: number;
  /** Degrees, 0 = upright, + = top pointing ahead (the swing), - = leaning back. */
  forward: number;
}

export const IDENTITY: Quat = [0, 0, 0, 1];

export function multiply(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function conjugate(q: Quat): Quat {
  return [-q[0], -q[1], -q[2], q[3]];
}

export function normalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (len < 1e-9) return IDENTITY;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

function axisAngle(axis: "x" | "y" | "z", angle: number): Quat {
  const s = Math.sin(angle / 2);
  const c = Math.cos(angle / 2);
  return [axis === "x" ? s : 0, axis === "y" ? s : 0, axis === "z" ? s : 0, c];
}

/**
 * W3C deviceorientation (degrees): R = Rz(alpha) * Rx(beta) * Ry(gamma) (intrinsic Z-X'-Y'').
 * The result rotates device-frame vectors into the earth frame (x east, y north, z up).
 */
export function fromDeviceOrientation(alpha: number, beta: number, gamma: number): Quat {
  const qz = axisAngle("z", alpha * DEG);
  const qx = axisAngle("x", beta * DEG);
  const qy = axisAngle("y", gamma * DEG);
  return normalize(multiply(multiply(qz, qx), qy));
}

/** Rotation of `q` relative to the neutral pose `q0`, in the phone frame at neutral: conj(q0) * q. */
export function relativeTo(q0: Quat, q: Quat): Quat {
  return normalize(multiply(conjugate(q0), q));
}

/**
 * Relative quaternion whose top leans `lateral` to the right and then points `forward` ahead
 * (radians): Rx(-forward) * Rz(-lateral). Used by the touch pad fallback and inverse of `toTilt`.
 */
export function fromTip(lateral: number, forward: number): Quat {
  return normalize(multiply(axisAngle("x", -forward), axisAngle("z", -lateral)));
}

/** Reads the tip of the phone (its +y axis) from a relative quaternion, in degrees. */
export function toTilt(q: Quat): Tilt {
  const [x, y, z, w] = normalize(q);
  // Second column of the rotation matrix = the rotated +y axis.
  const tx = 2 * (x * y - z * w);
  const ty = 1 - 2 * (x * x + z * z);
  const tz = 2 * (y * z + x * w);
  const lateral = Math.asin(Math.max(-1, Math.min(1, tx)));
  const forward = Math.atan2(-tz, ty);
  return { lateral: lateral / DEG, forward: forward / DEG };
}

/** Rounds to 4 decimals (keeps the 60 Hz messages small). */
export function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
