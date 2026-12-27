import { Quaternion, Vector3 } from "three";

/*
 * Physics of a throw, computed in one go before it is shown. One unit is one die; the floor is
 * z = 0, x goes right and y goes up on the screen. The dice do not know the result: the server
 * already rolled, and `faceTurn` says how to turn each die before the throw so that it lands on it.
 */

export interface ThrowOptions {
  count: number;
  /** Half of the screen, in dice. */
  halfW: number;
  halfH: number;
  /** Where the throw aims. */
  target: { x: number; y: number };
  random: () => number;
}

export interface DiePose {
  position: Vector3;
  rotation: Quaternion;
}

export interface Throw {
  /** `frames[frame][die]`, `FRAME_S` apart. */
  frames: DiePose[][];
  settled: boolean;
}

export const FRAME_S = 1 / 60;
const SUBSTEPS = 4;
const STEP = FRAME_S / SUBSTEPS;
const MAX_FRAMES = 150;
const ATTEMPTS = 12;

const GRAVITY = 55;
const RESTITUTION = 0.38;
/** Slower hits than this do not bounce, or the dice would never rest. */
const BOUNCE_SPEED = 1.5;
const FRICTION = 0.4;
/** Moment of inertia of a cube of side 1 and mass 1 (the same around every axis). */
const INERTIA = 1 / 6;
/** Dice hit each other as spheres: a bit more than the half side, less than the half diagonal. */
const DIE_RADIUS = 0.66;

const UP = new Vector3(0, 0, 1);
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), UP] as const;
const CORNERS = [-0.5, 0.5].flatMap((x) =>
  [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new Vector3(x, y, z))),
);

interface Body extends DiePose {
  velocity: Vector3;
  spin: Vector3;
  /** Came in through the bottom edge, which then closes behind it. */
  inside: boolean;
}

interface Plane {
  normal: Vector3;
  /** Points with `normal · p < offset` are behind it. */
  offset: number;
}

function push(body: Body, impulse: Vector3, arm: Vector3): void {
  body.velocity.add(impulse);
  body.spin.addScaledVector(new Vector3().crossVectors(arm, impulse), 1 / INERTIA);
}

function speedAt(body: Body, arm: Vector3): Vector3 {
  return new Vector3().crossVectors(body.spin, arm).add(body.velocity);
}

/** How much an impulse along `dir` changes the speed of the corner in that direction. */
function response(arm: Vector3, dir: Vector3): number {
  return 1 + new Vector3().crossVectors(arm, dir).lengthSq() / INERTIA;
}

function hitPlane(body: Body, arms: readonly Vector3[], plane: Plane): void {
  const { normal } = plane;
  const height = normal.dot(body.position) - plane.offset;
  if (height > 0.87) return;
  let deepest = 0;
  for (const arm of arms) {
    const depth = -(height + normal.dot(arm));
    if (depth <= 0) continue;
    deepest = Math.max(deepest, depth);
    const speed = speedAt(body, arm);
    const into = -speed.dot(normal);
    if (into <= 0) continue;
    const bounce = into > BOUNCE_SPEED ? RESTITUTION : 0;
    const hit = ((1 + bounce) * into) / response(arm, normal);
    push(body, normal.clone().multiplyScalar(hit), arm);
    const slide = speedAt(body, arm);
    slide.addScaledVector(normal, -slide.dot(normal));
    const slideSpeed = slide.length();
    if (slideSpeed < 1e-6) continue;
    slide.divideScalar(slideSpeed);
    const grip = Math.min(slideSpeed / response(arm, slide), FRICTION * hit);
    push(body, slide.multiplyScalar(-grip), arm);
  }
  body.position.addScaledVector(normal, deepest * 0.35);
}

function hitEachOther(a: Body, b: Body): void {
  const gap = new Vector3().subVectors(b.position, a.position);
  const distance = gap.length();
  const overlap = DIE_RADIUS * 2 - distance;
  if (overlap <= 0 || distance < 1e-6) return;
  gap.divideScalar(distance);
  a.position.addScaledVector(gap, -overlap * 0.2);
  b.position.addScaledVector(gap, overlap * 0.2);
  const closing = new Vector3().subVectors(a.velocity, b.velocity).dot(gap);
  if (closing <= 0) return;
  const hit = (closing * (1 + RESTITUTION)) / 2;
  a.velocity.addScaledVector(gap, -hit);
  b.velocity.addScaledVector(gap, hit);
}

function step(bodies: readonly Body[], room: readonly Plane[], entry: Plane): void {
  for (const body of bodies) {
    body.velocity.z -= GRAVITY * STEP;
    body.position.addScaledVector(body.velocity, STEP);
    const angle = body.spin.length() * STEP;
    if (angle > 1e-9) {
      const turn = new Quaternion().setFromAxisAngle(body.spin.clone().normalize(), angle);
      body.rotation.premultiply(turn).normalize();
    }
    body.spin.multiplyScalar(1 - 0.8 * STEP);
    if (body.position.y > entry.offset + 0.9) body.inside = true;
    const arms = CORNERS.map((corner) => corner.clone().applyQuaternion(body.rotation));
    for (const plane of room) hitPlane(body, arms, plane);
    if (body.inside) hitPlane(body, arms, entry);
  }
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) hitEachOther(a, b);
  });
}

function isResting(body: Body): boolean {
  const flat = AXES.some((axis) => Math.abs(axis.clone().applyQuaternion(body.rotation).z) > 0.997);
  return flat && body.position.z < 0.56 && body.velocity.length() < 0.8 && body.spin.length() < 1;
}

function launch({ count, halfH, target, random }: ThrowOptions): Body[] {
  const spread = (size: number) => (random() - 0.5) * 2 * size;
  const startX = target.x * 0.6 + spread(1);
  const startY = -halfH - 1.2;
  return Array.from({ length: count }, (_, i) => {
    const position = new Vector3(
      startX + (i - (count - 1) / 2) * 1.35,
      startY - random() * 0.8,
      1.5 + random() * 1.5,
    );
    const velocity = new Vector3(
      (target.x - position.x) * 1.4 + spread(2),
      Math.max(11, (target.y - position.y) * 2.2) * (0.9 + random() * 0.25),
      5 + random() * 4,
    );
    return {
      position,
      velocity,
      rotation: new Quaternion(spread(1), spread(1), spread(1), spread(1)).normalize(),
      // Rolls forward, in the direction of the throw, with some wobble.
      spin: new Vector3(-velocity.y * 1.3 + spread(5), velocity.x + spread(6), spread(7)),
      inside: false,
    };
  });
}

function attempt(options: ThrowOptions): Throw {
  const { halfW, halfH } = options;
  const room: Plane[] = [
    { normal: UP, offset: 0 },
    { normal: new Vector3(1, 0, 0), offset: -halfW },
    { normal: new Vector3(-1, 0, 0), offset: -halfW },
    { normal: new Vector3(0, -1, 0), offset: -halfH },
  ];
  const entry: Plane = { normal: new Vector3(0, 1, 0), offset: -halfH };
  const bodies = launch(options);
  const frames: DiePose[][] = [];
  const snapshot = () =>
    frames.push(
      bodies.map((b) => ({ position: b.position.clone(), rotation: b.rotation.clone() })),
    );
  snapshot();
  while (frames.length < MAX_FRAMES) {
    for (let i = 0; i < SUBSTEPS; i++) step(bodies, room, entry);
    snapshot();
    if (bodies.every((b) => b.inside && isResting(b))) return { frames, settled: true };
  }
  return { frames, settled: false };
}

/** A throw where every die ends lying flat on the screen (tries again when one gets stuck). */
export function simulateThrow(options: ThrowOptions): Throw {
  let last = attempt(options);
  for (let i = 1; i < ATTEMPTS && !last.settled; i++) last = attempt(options);
  // What happens before the first die shows up at the edge would only look like a delay.
  const entrance = -options.halfH - 0.6;
  const first = last.frames.findIndex((dice) => dice.some((d) => d.position.y > entrance));
  return { ...last, frames: last.frames.slice(Math.max(0, first)) };
}

/**
 * Rotation that shows each face (order of `DiceSkin.faces`: +x, -x, +y, -y, +z, -z, as in three's
 * boxes) to the camera, upright.
 */
export const FACE_TO_CAMERA: readonly Quaternion[] = (
  [
    [0, 1, 0, -90],
    [0, 1, 0, 90],
    [1, 0, 0, 90],
    [1, 0, 0, -90],
    [0, 1, 0, 0],
    [0, 1, 0, 180],
  ] as const
).map(([x, y, z, degrees]) =>
  new Quaternion().setFromAxisAngle(new Vector3(x, y, z), (degrees * Math.PI) / 180),
);

/** The 24 ways to turn a cube onto itself. */
const CUBE_TURNS: readonly Quaternion[] = [0, 1, 2, 3].flatMap((quarter) => {
  const spin = new Quaternion().setFromAxisAngle(UP, (quarter * Math.PI) / 2);
  return FACE_TO_CAMERA.map((face) => spin.clone().multiply(face));
});

/**
 * Turn to apply to the die before the throw (`rotation * turn`) so that a throw that ends in
 * `landed` ends with `face` up, as upright as possible. The cube looks the same to the physics.
 */
export function faceTurn(landed: Quaternion, face: number): Quaternion {
  const goal = FACE_TO_CAMERA[face] ?? new Quaternion();
  let best = new Quaternion();
  let bestAngle = Infinity;
  for (const turn of CUBE_TURNS) {
    const angle = landed.clone().multiply(turn).angleTo(goal);
    if (angle < bestAngle) {
      best = turn;
      bestAngle = angle;
    }
  }
  return best.clone();
}
