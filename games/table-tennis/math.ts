/**
 * Tiny vector/quaternion helpers on the plain tuples of `types.ts` (no three.js on the server).
 * Quaternions are [x, y, z, w]; `quatMul(a, b)` applies `b` first, then `a`
 * (so `quatRotate(quatMul(a, b), v) === quatRotate(a, quatRotate(b, v))`).
 */
import type { Quat, Vec3 } from "./types";

export const QUAT_IDENTITY: Quat = [0, 0, 0, 1];

export const vec = (x: number, y: number, z: number): Vec3 => [x, y, z];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len < 1e-9 ? [0, 0, 0] : [a[0] / len, a[1] / len, a[2] / len];
}

export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (len < 1e-9) return [0, 0, 0, 1];
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export const quatConjugate = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];

export function quatMul(a: Quat, b: Quat): Quat {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** Rotation of `angle` radians around the (unit) `axis`. */
export function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle / 2;
  const s = Math.sin(half);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(half)];
}

/** Rotates a vector by a unit quaternion. */
export function quatRotate(q: Quat, v: Vec3): Vec3 {
  const u: Vec3 = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[3])), cross(u, t));
}

/** Spherical interpolation along the shortest arc. */
export function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bx = b[0];
  let by = b[1];
  let bz = b[2];
  let bw = b[3];
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  let ka: number;
  let kb: number;
  if (cos > 0.9995) {
    // Nearly parallel: plain lerp (then normalize) avoids dividing by ~0.
    ka = 1 - t;
    kb = t;
  } else {
    const angle = Math.acos(cos);
    const sin = Math.sin(angle);
    ka = Math.sin((1 - t) * angle) / sin;
    kb = Math.sin(t * angle) / sin;
  }
  return quatNormalize([
    a[0] * ka + bx * kb,
    a[1] * ka + by * kb,
    a[2] * ka + bz * kb,
    a[3] * ka + bw * kb,
  ]);
}

/**
 * Angular velocity (rad/s, world frame) that takes `from` to `to` in `dt` seconds.
 */
export function quatAngularVelocity(from: Quat, to: Quat, dt: number): Vec3 {
  if (dt <= 0) return [0, 0, 0];
  let d = quatMul(to, quatConjugate(from));
  if (d[3] < 0) d = [-d[0], -d[1], -d[2], -d[3]];
  const s = Math.hypot(d[0], d[1], d[2]);
  if (s < 1e-9) return [0, 0, 0];
  const angle = 2 * Math.atan2(s, d[3]);
  return scale([d[0] / s, d[1] / s, d[2] / s], angle / dt);
}

/**
 * Yaw (rotation around world +Y, right-handed: positive turns +X towards -Z) of the direction
 * a quaternion gives to local +X. Returns 0 when that direction is (almost) vertical.
 */
export function yawOf(q: Quat): number {
  const n = quatRotate(q, [1, 0, 0]);
  if (Math.hypot(n[0], n[2]) < 1e-3) return 0;
  return Math.atan2(-n[2], n[0]);
}

/** Elevation (radians, positive up) of the direction a quaternion gives to local +X. */
export function pitchOf(q: Quat): number {
  const n = quatRotate(q, [1, 0, 0]);
  return Math.asin(clamp(n[1], -1, 1));
}
