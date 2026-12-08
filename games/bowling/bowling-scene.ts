import * as THREE from "three";
import { addStudioLights, disposeGeometries, toon } from "@party-games/characters/three";
import { BALL_RADIUS, PIN_POSITIONS, ballX } from "./rules";
import type { HostView, RollInfo } from "./types";

/*
 * The 3D lane shown on the TV. It is fed with host views and only animates: the server
 * already decided how many pins fall (`roll.knocked`), so the scene just plays it back.
 * Framework-free, so the React host only creates it and forwards views.
 *
 * Axes: x is across the lane (-1 .. 1 = lane width), z runs from the foul line (0)
 * towards the pins (negative), y is up.
 */

const LANE_LEN = 18;
const LANE_HALF = 1;
const GUTTER_W = 0.3;
const GUTTER_DEPTH = 0.12;
const PIN_SCALE = 1.4;
const BALL_VISUAL_R = BALL_RADIUS * 1.15;
const BACKDROP = 0x1a1033;
/** The ball starts this far behind the foul line. */
const BALL_START_Z = 0.6;

interface Fall {
  /** Seconds after the roll starts. */
  start: number;
  dir: THREE.Vector3;
  speed: number;
  spin: number;
}

class Pin {
  readonly group = new THREE.Group();
  fall: Fall | null = null;

  constructor(
    readonly home: THREE.Vector3,
    geometry: THREE.BufferGeometry,
    ringGeometry: THREE.BufferGeometry,
  ) {
    const body = new THREE.Mesh(geometry, toon("#f7f3ea"));
    const upper = new THREE.Mesh(ringGeometry, toon("#d62839"));
    upper.position.y = 0.7;
    const lower = new THREE.Mesh(ringGeometry, toon("#d62839"));
    lower.position.y = 0.76;
    this.group.add(body, upper, lower);
    this.group.scale.setScalar(PIN_SCALE);
    this.reset(true);
  }

  reset(visible: boolean): void {
    this.fall = null;
    this.group.visible = visible;
    this.group.position.copy(this.home);
    this.group.quaternion.identity();
  }

  update(elapsed: number): void {
    const fall = this.fall;
    if (!fall) return;
    const t = elapsed - fall.start;
    if (t <= 0) return;
    const p = Math.min(1, t / 0.6);
    const angle = (Math.PI / 2) * 0.98 * p * p;
    const axis = new THREE.Vector3(fall.dir.z, 0, -fall.dir.x).normalize();
    this.group.quaternion.setFromAxisAngle(axis, angle);
    const slide = (fall.speed * (1 - Math.exp(-t * 3))) / 3;
    this.group.position.set(
      this.home.x + fall.dir.x * slide,
      this.home.y +
        Math.sin(angle) * 0.1 +
        Math.sin(Math.min(1, t * 4) * Math.PI) * 0.12 * fall.spin,
      this.home.z + fall.dir.z * slide,
    );
    // Pins that slide into the pit disappear.
    if (this.group.position.z < -LANE_LEN - 2.3) this.group.visible = false;
  }
}

function pinGeometry(): THREE.LatheGeometry {
  const profile: [number, number][] = [
    [0, 0],
    [0.1, 0],
    [0.12, 0.04],
    [0.158, 0.2],
    [0.15, 0.32],
    [0.105, 0.5],
    [0.075, 0.66],
    [0.08, 0.76],
    [0.105, 0.88],
    [0.09, 0.97],
    [0, 1],
  ];
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    20,
  );
}

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

export class BowlingScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80);
  private readonly pins: Pin[] = [];
  private readonly ball: THREE.Mesh;
  private readonly ballMaterial = new THREE.MeshToonMaterial({ color: "#8b5cf6" });
  private readonly pinGeo = pinGeometry();
  private readonly ringGeo = new THREE.TorusGeometry(0.1, 0.012, 6, 18);
  private readonly lookAt = new THREE.Vector3(0, 0.5, -LANE_LEN * 0.6);
  private view: HostView | null = null;
  private activeKey: number | null = null;
  private roll: RollInfo | null = null;
  private elapsed = 0;
  private shownAim = 0;
  private lastPhase: string | null = null;
  private lastStanding = "";
  private frame = 0;
  private last = performance.now();
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene.background = new THREE.Color(BACKDROP);
    this.scene.fog = new THREE.Fog(BACKDROP, 16, 38);
    addStudioLights(this.scene);
    const spot = new THREE.DirectionalLight("#fff1d0", 1.6);
    spot.position.set(0, 6, -LANE_LEN + 5);
    this.scene.add(spot);

    this.buildLane();
    for (const position of PIN_POSITIONS) {
      const pin = new Pin(
        new THREE.Vector3(position.x, 0, -LANE_LEN - position.z),
        this.pinGeo,
        this.ringGeo,
      );
      this.pins.push(pin);
      this.scene.add(pin.group);
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_VISUAL_R, 28, 20), this.ballMaterial);
    const holeMaterial = toon("#15101f");
    const holeGeometry = new THREE.SphereGeometry(0.025, 8, 6);
    for (const direction of [
      new THREE.Vector3(-0.25, 0.9, -0.3),
      new THREE.Vector3(0.25, 0.9, -0.3),
      new THREE.Vector3(0, 0.85, 0.25),
    ]) {
      const hole = new THREE.Mesh(holeGeometry, holeMaterial);
      hole.position.copy(direction.normalize().multiplyScalar(BALL_VISUAL_R));
      this.ball.add(hole);
    }
    this.scene.add(this.ball);

    this.camera.position.set(0, 1.35, 3.6);
    this.loop = this.loop.bind(this);
    this.frame = requestAnimationFrame(this.loop);
  }

  private buildLane(): void {
    const wood = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_HALF * 2, 0.1, LANE_LEN + 5),
      toon("#e0aa6c"),
    );
    wood.position.set(0, -0.05, -(LANE_LEN + 5) / 2 + 2.5);
    this.scene.add(wood);

    const approach = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_HALF * 2 + GUTTER_W * 2, 0.1, 3),
      toon("#c58a50"),
    );
    approach.position.set(0, -0.05, 2.5 + 0.5);
    this.scene.add(approach);

    for (const side of [-1, 1]) {
      const gutter = new THREE.Mesh(
        new THREE.BoxGeometry(GUTTER_W, 0.1, LANE_LEN + 4),
        toon("#241b3a"),
      );
      gutter.position.set(
        side * (LANE_HALF + GUTTER_W / 2),
        -0.05 - GUTTER_DEPTH,
        -(LANE_LEN + 4) / 2 + 1.5,
      );
      this.scene.add(gutter);
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, LANE_LEN + 4),
        new THREE.MeshBasicMaterial({ color: side < 0 ? "#00e5ff" : "#ff2e93" }),
      );
      strip.position.set(side * (LANE_HALF + GUTTER_W + 0.04), 0.02, -(LANE_LEN + 4) / 2 + 1.5);
      this.scene.add(strip);
    }

    // Aiming arrows on the lane.
    const arrow = new THREE.ConeGeometry(0.06, 0.4, 3);
    for (let i = -3; i <= 3; i++) {
      const mark = new THREE.Mesh(arrow, toon("#7a4a1e"));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(i * 0.25, 0.006, -4.5 - (3 - Math.abs(i)) * 0.35);
      mark.scale.set(1, 1, 0.01);
      this.scene.add(mark);
    }

    // Pit and masking unit behind the pins.
    const pit = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_HALF * 2 + GUTTER_W * 2 + 0.6, 0.1, 2.6),
      toon("#0d0818"),
    );
    pit.position.set(0, -0.15, -LANE_LEN - 2.1);
    this.scene.add(pit);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.6, 0.2), toon("#3b1e6e"));
    wall.position.set(0, 1.1, -LANE_LEN - 3.5);
    this.scene.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 80), toon("#201438"));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.3, -20);
    this.scene.add(floor);
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setView(view: HostView, ballColor: string): void {
    this.view = view;
    this.ballMaterial.color.set(ballColor);

    const sig = view.standing.map((up) => (up ? "1" : "0")).join("");
    const settled = view.phase === "aiming" || view.phase === "ready" || view.phase === "final";
    if (settled && (view.phase !== this.lastPhase || sig !== this.lastStanding)) {
      this.resetPins(view.standing);
      this.roll = null;
      this.activeKey = null;
    }
    this.lastPhase = view.phase;
    this.lastStanding = sig;

    const roll = view.roll;
    if (
      roll &&
      this.activeKey !== roll.key &&
      (view.phase === "rolling" || view.phase === "result")
    ) {
      this.activeKey = roll.key;
      if (view.phase === "rolling") {
        this.startRoll(roll, view.standing, view.remainingMs);
      } else {
        // Joined late (reconnected host): show the pins as they are, no animation.
        this.roll = null;
        this.resetPins(view.standing);
      }
    }
  }

  private resetPins(standing: readonly boolean[]): void {
    this.pins.forEach((pin, i) => pin.reset(standing[i] === true));
  }

  private startRoll(
    roll: RollInfo,
    standing: readonly boolean[],
    remainingMs: number | null,
  ): void {
    this.roll = roll;
    this.elapsed = remainingMs === null ? 0 : Math.max(0, (roll.durationMs - remainingMs) / 1000);
    this.resetPins(standing);
    const travel = roll.travelMs / 1000;
    const impactX = ballX(roll, 1);
    for (const index of roll.knocked) {
      const pin = this.pins[index];
      const position = PIN_POSITIONS[index];
      if (!pin || !position) continue;
      const dir = new THREE.Vector3(
        (position.x - impactX) * 1.3 + (Math.random() - 0.5) * 0.9,
        0,
        -(0.7 + Math.random() * 0.6),
      ).normalize();
      pin.fall = {
        start: travel + position.z * 0.12 + Math.random() * 0.12,
        dir,
        speed: 1.4 + Math.random() * 1.8 + roll.power * 1.2,
        spin: Math.random(),
      };
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    disposeGeometries(this.scene);
    this.pinGeo.dispose();
    this.ringGeo.dispose();
    this.ballMaterial.dispose();
    this.renderer.dispose();
  }

  private updateBall(dt: number): number {
    const view = this.view;
    const roll = this.roll;
    const phase = view?.phase;
    let progress = 0;
    this.ball.visible = phase === "aiming" || phase === "rolling" || phase === "ready";
    if (phase === "rolling" && roll) {
      this.elapsed += dt;
      const travel = roll.travelMs / 1000;
      const t = Math.min(1, this.elapsed / travel);
      progress = t;
      let x = ballX(roll, t);
      let y = BALL_VISUAL_R;
      if (Math.abs(x) > LANE_HALF) {
        // Gutter ball: drops into the channel and stays there.
        x =
          Math.sign(x) *
          Math.min(LANE_HALF + GUTTER_W / 2, LANE_HALF + (Math.abs(x) - LANE_HALF) * 3);
        y -= GUTTER_DEPTH * 1.6;
      }
      let z = BALL_START_Z - t * (LANE_LEN + BALL_START_Z);
      if (this.elapsed > travel) {
        // Past the pins: into the pit.
        const after = this.elapsed - travel;
        z -= after * 6;
        y = Math.max(-0.3, y - after * after * 4);
        progress = 1;
      }
      this.ball.position.set(x, y, z);
      this.ball.rotation.x = z / BALL_VISUAL_R;
      this.ball.rotation.z = roll.spin * t * 2;
      if (z < -LANE_LEN - 3) this.ball.visible = false;
    } else if (this.ball.visible) {
      const aim = view?.aim ?? 0;
      this.shownAim += (aim - this.shownAim) * Math.min(1, dt * 12);
      this.ball.position.set(this.shownAim, BALL_VISUAL_R, BALL_START_Z);
      this.ball.rotation.set(0, 0, 0);
    }
    if (phase === "result" || phase === "final") progress = 1;
    return progress;
  }

  private loop(now: number): void {
    if (this.disposed) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const progress = this.updateBall(dt);
    for (const pin of this.pins) pin.update(this.elapsed);

    // Camera: behind the ball while aiming, then it follows the ball down the lane.
    const chase = smoothstep(Math.min(1, progress));
    const target = new THREE.Vector3(
      this.shownAim * 0.5 * (1 - chase),
      1.35 + chase * 0.35,
      3.6 + chase * (-LANE_LEN + 5.2 - 3.6),
    );
    const focus = new THREE.Vector3(0, 0.55, -LANE_LEN * (0.6 + 0.4 * chase));
    const ease = Math.min(1, dt * 4);
    this.camera.position.lerp(target, ease);
    this.lookAt.lerp(focus, ease);
    this.camera.lookAt(this.lookAt);

    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.loop);
  }
}
