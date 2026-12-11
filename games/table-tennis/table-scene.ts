import * as THREE from "three";
import type { PublicPlayer } from "@party-games/protocol";
import {
  BALL_RADIUS,
  GRAVITY,
  HANDLE_LENGTH,
  INTERPOLATION_DELAY,
  NET_HEIGHT,
  NET_OVERHANG,
  PADDLE_RADIUS,
  PADDLE_THICKNESS,
  TABLE_HEIGHT,
  TABLE_LENGTH,
  TABLE_WIDTH,
} from "./config";
import type { HostView, PaddlePose, Phase, Quat, Side, Vec3 } from "./types";

/*
 * The 3D table shown on the TV. Fed with host views (~30 Hz); it interpolates between them
 * (rendering INTERPOLATION_DELAY in the past) and only draws: the server decides everything.
 * Framework-free, like the bowling scene. World frame: see types.ts (y up, x along the table).
 */

/** The ball is drawn a bit bigger than the physics ball so it is readable on the TV. */
const BALL_VISUAL_SCALE = 1.3;
const BACKGROUND = 0x9fd3f2;
const TABLE_COLOR = 0x174a8b;
const LINE_COLOR = 0xffffff;
const NET_COLOR = 0xeeeeee;
const LEG_COLOR = 0x222b38;
const HANDLE_COLOR = 0xb9824a;
const TABLE_THICKNESS = 0.04;
/** Camera: behind the end, above the table, looking a bit past the net. */
const CAMERA_BEHIND_END = 1.4;
const CAMERA_HEIGHT = 0.75;
const CAMERA_LOOK_AT_X = 0.35;
const CAMERA_LOOK_AT_Y = 0.05;
const CAMERA_FOV = 58;
/** Interpolation tuning. */
const MAX_EXTRAPOLATION_S = 0.1;
const OFFSET_SMOOTHING = 0.08;
const MAX_SNAPSHOTS = 24;
const SNAP_SIM_JUMP_S = 0.5;
const SNAP_CLOCK_ERROR_S = 0.25;
const TELEPORT_DISTANCE = 1.2;

export type Layout = "split" | Side;

interface Snapshot {
  t: number;
  phase: Phase;
  ball: { pos: Vec3; vel: Vec3 } | null;
  paddles: [PaddlePose, PaddlePose];
}

const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
const lerp3 = (a: Vec3, b: Vec3, f: number): Vec3 => [
  lerp(a[0], b[0], f),
  lerp(a[1], b[1], f),
  lerp(a[2], b[2], f),
];

function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function slerp(a: Quat, b: Quat, f: number): Quat {
  const qa = new THREE.Quaternion(a[0], a[1], a[2], a[3]);
  const qb = new THREE.Quaternion(b[0], b[1], b[2], b[3]);
  qa.slerp(qb, f);
  return [qa.x, qa.y, qa.z, qa.w];
}

function snapshotFrom(view: HostView): Snapshot {
  return {
    t: view.simTime,
    phase: view.phase,
    ball: view.ball,
    paddles: [view.sides[0].paddle, view.sides[1].paddle],
  };
}

/** Pose at `time` between two snapshots (or extrapolated past the newest). */
export function sampleSnapshots(
  buffer: readonly Snapshot[],
  time: number,
): { ball: { pos: Vec3 } | null; paddles: [PaddlePose, PaddlePose] } | null {
  const newest = buffer[buffer.length - 1];
  const oldest = buffer[0];
  if (!newest || !oldest) return null;
  if (time >= newest.t) {
    let ball = newest.ball ? { pos: newest.ball.pos } : null;
    if (newest.ball && (newest.phase === "rally" || newest.phase === "toss")) {
      const dt = Math.min(time - newest.t, MAX_EXTRAPOLATION_S);
      const { pos, vel } = newest.ball;
      ball = {
        pos: [
          pos[0] + vel[0] * dt,
          pos[1] + vel[1] * dt - 0.5 * GRAVITY * dt * dt,
          pos[2] + vel[2] * dt,
        ],
      };
    }
    return { ball, paddles: newest.paddles };
  }
  if (time <= oldest.t) return { ball: oldest.ball, paddles: oldest.paddles };
  let i = buffer.length - 2;
  while (i > 0 && (buffer[i]?.t ?? 0) > time) i--;
  const a = buffer[i];
  const b = buffer[i + 1];
  if (!a || !b) return { ball: newest.ball, paddles: newest.paddles };
  const span = b.t - a.t;
  const f = span > 1e-6 ? Math.min(1, Math.max(0, (time - a.t) / span)) : 1;
  let ball: { pos: Vec3 } | null = null;
  if (a.ball && b.ball) {
    ball =
      distance(a.ball.pos, b.ball.pos) > TELEPORT_DISTANCE
        ? { pos: b.ball.pos }
        : { pos: lerp3(a.ball.pos, b.ball.pos, f) };
  } else {
    ball = b.ball ?? null;
  }
  const paddle = (side: Side): PaddlePose => ({
    pos: lerp3(a.paddles[side].pos, b.paddles[side].pos, f),
    quat: slerp(a.paddles[side].quat, b.paddles[side].quat, f),
  });
  return { ball, paddles: [paddle(0), paddle(1)] };
}

/** Back rubber of the paddles (the front uses the player color). */
const BACK_RUBBER_COLOR = 0x1c1c1c;

class PaddleMesh {
  readonly group = new THREE.Group();
  private readonly blade: THREE.Mesh;
  private readonly bladeMaterial = new THREE.MeshLambertMaterial({ color: 0xcc2233 });

  constructor() {
    // Cylinder axis is Y by default: turn it so the face normal is local +X. Two halves: the
    // front rubber in the player's color, the back one black (shows the backhand when twisted).
    const bladeGeometry = new THREE.CylinderGeometry(
      PADDLE_RADIUS,
      PADDLE_RADIUS,
      PADDLE_THICKNESS / 2,
      40,
    );
    bladeGeometry.rotateZ(-Math.PI / 2);
    this.blade = new THREE.Mesh(bladeGeometry, this.bladeMaterial);
    this.blade.position.x = PADDLE_THICKNESS / 4;
    const back = new THREE.Mesh(
      bladeGeometry,
      new THREE.MeshLambertMaterial({ color: BACK_RUBBER_COLOR }),
    );
    back.position.x = -PADDLE_THICKNESS / 4;
    this.group.add(back);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(PADDLE_THICKNESS * 1.6, HANDLE_LENGTH, 0.026),
      new THREE.MeshLambertMaterial({ color: HANDLE_COLOR }),
    );
    handle.position.y = -(PADDLE_RADIUS + HANDLE_LENGTH / 2 - 0.01);
    this.group.add(this.blade, handle);
  }

  setColor(color: string): void {
    this.bladeMaterial.color.set(color);
  }

  setPose(pose: PaddlePose): void {
    this.group.position.set(...pose.pos);
    this.group.quaternion.set(...pose.quat);
  }
}

export class TableScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly cameras: [THREE.PerspectiveCamera, THREE.PerspectiveCamera];
  private readonly paddles: [PaddleMesh, PaddleMesh] = [new PaddleMesh(), new PaddleMesh()];
  private readonly ball: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly buffer: Snapshot[] = [];
  private offset: number | null = null;
  private lastLocal = 0;
  private layout: Layout = "split";
  private width = 1;
  private height = 1;
  private frame = 0;
  private disposed = false;
  private lastRendered: { ball: { pos: Vec3 } | null; paddles: [PaddlePose, PaddlePose] } | null =
    null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(BACKGROUND);
    this.scene.background = new THREE.Color(BACKGROUND);

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-1.5, 4, 2);
    this.scene.add(sun);

    this.buildTable();
    this.scene.add(this.paddles[0].group, this.paddles[1].group);
    this.paddles[0].setPose({ pos: [-TABLE_LENGTH / 2 - 0.25, 0.2, 0], quat: [0, 0, 0, 1] });
    this.paddles[1].setPose({ pos: [TABLE_LENGTH / 2 + 0.25, 0.2, 0], quat: [0, 1, 0, 0] });

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * BALL_VISUAL_SCALE, 20, 14),
      new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }),
    );
    this.ball.visible = false;
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(BALL_RADIUS * BALL_VISUAL_SCALE * 1.2, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.001;
    this.shadow.visible = false;
    this.scene.add(this.ball, this.shadow);

    const camera = (side: Side): THREE.PerspectiveCamera => {
      const sign = side === 0 ? -1 : 1;
      const cam = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.05, 30);
      cam.position.set(sign * (TABLE_LENGTH / 2 + CAMERA_BEHIND_END), CAMERA_HEIGHT, 0);
      cam.lookAt(-sign * CAMERA_LOOK_AT_X, CAMERA_LOOK_AT_Y, 0);
      return cam;
    };
    this.cameras = [camera(0), camera(1)];

    const loop = () => {
      if (this.disposed) return;
      this.frame = requestAnimationFrame(loop);
      this.render(performance.now() / 1000);
    };
    this.frame = requestAnimationFrame(loop);
  }

  private buildTable(): void {
    const dark = new THREE.MeshLambertMaterial({ color: TABLE_COLOR });
    const white = new THREE.MeshBasicMaterial({ color: LINE_COLOR });
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE_LENGTH, TABLE_THICKNESS, TABLE_WIDTH),
      dark,
    );
    top.position.y = -TABLE_THICKNESS / 2;
    this.scene.add(top);

    const line = (w: number, d: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.002, d), white);
      mesh.position.set(x, 0.0012, z);
      this.scene.add(mesh);
    };
    const edge = 0.02;
    line(TABLE_LENGTH, edge, 0, TABLE_WIDTH / 2 - edge / 2);
    line(TABLE_LENGTH, edge, 0, -TABLE_WIDTH / 2 + edge / 2);
    line(edge, TABLE_WIDTH, TABLE_LENGTH / 2 - edge / 2, 0);
    line(edge, TABLE_WIDTH, -TABLE_LENGTH / 2 + edge / 2, 0);
    line(TABLE_LENGTH, 0.006, 0, 0); // center line

    const legHeight = TABLE_HEIGHT - TABLE_THICKNESS;
    const legMaterial = new THREE.MeshLambertMaterial({ color: LEG_COLOR });
    const legGeometry = new THREE.BoxGeometry(0.06, legHeight, 0.06);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeometry, legMaterial);
        leg.position.set(
          sx * (TABLE_LENGTH / 2 - 0.2),
          -TABLE_THICKNESS - legHeight / 2,
          sz * (TABLE_WIDTH / 2 - 0.1),
        );
        this.scene.add(leg);
      }
    }

    const netWidth = TABLE_WIDTH + 2 * NET_OVERHANG;
    const net = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, NET_HEIGHT, netWidth),
      new THREE.MeshLambertMaterial({ color: NET_COLOR, transparent: true, opacity: 0.85 }),
    );
    net.position.y = NET_HEIGHT / 2;
    this.scene.add(net);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.015, netWidth), white);
    tape.position.y = NET_HEIGHT;
    this.scene.add(tape);
    const postGeometry = new THREE.CylinderGeometry(0.012, 0.012, NET_HEIGHT + 0.02, 10);
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeometry, legMaterial);
      post.position.set(0, (NET_HEIGHT + 0.02) / 2, sz * (netWidth / 2));
      this.scene.add(post);
    }
  }

  /** "split": both halves; a side: that side's view fills the screen (the other is a bot). */
  setLayout(layout: Layout): void {
    this.layout = layout;
    this.applyAspect();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.renderer.setSize(this.width, this.height, false);
    this.applyAspect();
  }

  private applyAspect(): void {
    const aspect = (this.layout === "split" ? this.width / 2 : this.width) / this.height;
    for (const cam of this.cameras) {
      cam.aspect = aspect;
      // Narrow views keep the table width visible by widening the vertical field.
      cam.fov = aspect < 1 ? CAMERA_FOV + (1 - aspect) * 25 : CAMERA_FOV;
      cam.updateProjectionMatrix();
    }
  }

  update(view: HostView, players: readonly PublicPlayer[]): void {
    const byId = new Map(players.map((p) => [p.id, p]));
    for (const side of [0, 1] as const) {
      this.paddles[side].setColor(byId.get(view.sides[side].playerId)?.color ?? "#cc2233");
    }
    const local = performance.now() / 1000;
    const snap = snapshotFrom(view);
    const last = this.buffer[this.buffer.length - 1];
    const sample = local - snap.t;
    let reset = this.offset === null || !last;
    if (last) {
      const dSim = snap.t - last.t;
      const dLocal = local - this.lastLocal;
      if (dSim < 0 || dSim > SNAP_SIM_JUMP_S) reset = true;
      else if (dSim > 0 && Math.abs(dLocal - dSim) > SNAP_CLOCK_ERROR_S) reset = true;
      else if (dSim === 0) {
        // Same simulated instant (paused): just replace the newest snapshot.
        this.buffer[this.buffer.length - 1] = snap;
        this.lastLocal = local;
        return;
      }
    }
    if (reset) {
      this.buffer.length = 0;
      this.offset = sample;
    } else if (this.offset !== null) {
      this.offset += (sample - this.offset) * OFFSET_SMOOTHING;
    }
    this.buffer.push(snap);
    if (this.buffer.length > MAX_SNAPSHOTS) this.buffer.shift();
    this.lastLocal = local;
  }

  private render(now: number): void {
    if (this.offset !== null && this.buffer.length > 0) {
      const time = now - this.offset - INTERPOLATION_DELAY;
      this.lastRendered = sampleSnapshots(this.buffer, time) ?? this.lastRendered;
    }
    const pose = this.lastRendered;
    if (pose) {
      this.paddles[0].setPose(pose.paddles[0]);
      this.paddles[1].setPose(pose.paddles[1]);
      if (pose.ball) {
        const [x, y, z] = pose.ball.pos;
        this.ball.visible = true;
        this.ball.position.set(x, y, z);
        const onTable = Math.abs(x) < TABLE_LENGTH / 2 && Math.abs(z) < TABLE_WIDTH / 2 && y > 0;
        this.shadow.visible = onTable;
        if (onTable) {
          const height = y;
          this.shadow.position.set(x, 0.001, z);
          this.shadow.scale.setScalar(Math.max(0.4, 1.1 - height * 0.5));
          (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
            0,
            0.45 - height * 0.4,
          );
        }
      } else {
        this.ball.visible = false;
        this.shadow.visible = false;
      }
    }

    const r = this.renderer;
    r.setScissorTest(true);
    r.setClearColor(BACKGROUND);
    r.setViewport(0, 0, this.width, this.height);
    r.setScissor(0, 0, this.width, this.height);
    r.clear();
    if (this.layout === "split") {
      const half = Math.floor(this.width / 2);
      r.setViewport(0, 0, half, this.height);
      r.setScissor(0, 0, half, this.height);
      r.render(this.scene, this.cameras[0]);
      r.setViewport(half, 0, this.width - half, this.height);
      r.setScissor(half, 0, this.width - half, this.height);
      r.render(this.scene, this.cameras[1]);
    } else {
      r.setViewport(0, 0, this.width, this.height);
      r.setScissor(0, 0, this.width, this.height);
      r.render(this.scene, this.cameras[this.layout]);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        const material: THREE.Material | THREE.Material[] = object.material;
        for (const m of Array.isArray(material) ? material : [material]) materials.add(m);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.renderer.dispose();
  }
}
