import * as THREE from "three";
import { characterFor } from "@party-games/characters";
import {
  CharacterRig,
  addStudioLights,
  disposeGeometries,
  toon,
} from "@party-games/characters/three";
import type { HostView } from "./types";

/*
 * The TV scene: every player is a character on a stage, pumping a balloon through a hose.
 * Fed with host views; it diffs them to animate strokes and pops. Framework-free, so the
 * React host only creates it, forwards props and positions the HTML name plates.
 */

export interface ScenePlayer {
  id: string;
  avatar: string;
  color: string;
}

export interface LabelPosition {
  id: string;
  /** Pixels from the canvas' top-left corner. */
  x: number;
  y: number;
}

const SLOT_WIDTH = 2.2;
const BALLOON_R = 0.55;
const BALLOON_X = 0.68;
const KNOT_Y = 0.55;
const CONFETTI_COLORS = ["#ffd60a", "#ff2e93", "#00e5ff", "#b6ff3b", "#ffffff"];
/** Characters relax when they have not pumped for this long (seconds). */
const PUMP_MOOD_S = 1.1;

interface Confetti {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
}

class Slot {
  readonly group = new THREE.Group();
  readonly rig: CharacterRig;
  private readonly handle: THREE.Group;
  private readonly balloon: THREE.Group;
  private readonly balloonBody: THREE.Group;
  private shown = 0;
  private target = 0;
  private wobble = 0;
  private hiddenFor = 0;
  private sincePump = Infinity;
  lastTotal: number | null = null;
  lastPopped: number | null = null;

  constructor(
    readonly player: ScenePlayer,
    seed: number,
  ) {
    const color = new THREE.Color(player.color);
    this.rig = new CharacterRig(characterFor(player.avatar).kind, player.color, seed);
    this.rig.object.position.set(-0.35, 0, -0.08);
    this.rig.mood = "idle";

    // Spot light on the floor in the player's color + a blob shadow.
    const spot = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22 }),
    );
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(0.1, 0.051, 0.1);
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 32),
      new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(-0.35, 0.052, -0.05);

    // Pump: base, barrel and a handle that follows the character's stroke.
    const pump = new THREE.Group();
    pump.position.set(-0.35, 0.05, 0.4);
    const metal = toon("#9fb2d9");
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 24), toon("#4a4d6b"));
    base.position.y = 0.03;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 20), metal);
    barrel.position.y = 0.27;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 20), toon(color));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.3;
    this.handle = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 10), metal);
    rod.position.y = -0.14;
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.5, 4, 12), toon("#2b2f4a"));
    grip.rotation.z = Math.PI / 2;
    this.handle.add(rod, grip);
    pump.add(base, barrel, band, this.handle);

    // Hose from the pump base to the balloon's knot.
    const hose = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.2, 0.08, 0.45),
          new THREE.Vector3(0.2, 0.06, 0.55),
          new THREE.Vector3(BALLOON_X, 0.08, 0.3),
          new THREE.Vector3(BALLOON_X, 0.35, 0.18),
          new THREE.Vector3(BALLOON_X, KNOT_Y - 0.02, 0.12),
        ]),
        40,
        0.028,
        8,
      ),
      toon("#2b2f4a"),
    );

    this.balloon = new THREE.Group();
    this.balloon.position.set(BALLOON_X, KNOT_Y, 0.12);
    this.balloonBody = new THREE.Group();
    const skin = new THREE.Mesh(new THREE.SphereGeometry(BALLOON_R, 36, 28), toon(color));
    skin.scale.set(1, 1.15, 1);
    const shine = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }),
    );
    shine.scale.set(0.6, 1, 0.3);
    shine.position.set(-0.22, 0.25, 0.42);
    shine.rotation.z = 0.5;
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 14), toon(color));
    knot.position.y = -BALLOON_R * 1.15 + 0.01;
    this.balloonBody.add(skin, shine, knot);
    this.balloon.add(this.balloonBody);

    this.group.add(spot, shadow, this.rig.object, pump, hose, this.balloon);
    this.applyBalloon();
  }

  setFill(fill: number): void {
    this.target = Math.min(1, Math.max(0, fill));
  }

  stroke(): void {
    this.rig.pump();
    this.wobble = 1;
    this.sincePump = 0;
  }

  pop(): void {
    this.hiddenFor = 0.35;
    this.shown = 0;
    this.target = 0;
  }

  get balloonCenter(): THREE.Vector3 {
    return this.balloonBody.getWorldPosition(new THREE.Vector3());
  }

  get pumping(): boolean {
    return this.sincePump < PUMP_MOOD_S;
  }

  update(dt: number): void {
    this.sincePump += dt;
    this.rig.update(dt);
    this.handle.position.y = 0.56 - this.rig.pumpDepth * 0.18;
    this.hiddenFor = Math.max(0, this.hiddenFor - dt);
    this.shown += (this.target - this.shown) * (1 - Math.exp(-dt * 9));
    this.wobble = Math.max(0, this.wobble - dt * 3);
    this.applyBalloon();
  }

  private applyBalloon(): void {
    this.balloon.visible = this.hiddenFor <= 0;
    const s = 0.18 + 0.82 * this.shown;
    const wob = Math.sin(this.wobble * 18) * this.wobble * 0.08;
    const t = performance.now() / 1000;
    // Near popping, the balloon trembles.
    const tremble = this.shown > 0.8 ? Math.sin(t * 60) * 0.015 : 0;
    this.balloonBody.scale.set(s * (1 + wob + tremble), s * (1 - wob), s * (1 + wob - tremble));
    this.balloonBody.position.y = BALLOON_R * 1.15 * s;
    this.balloon.rotation.z = Math.sin(t * 1.3 + this.player.id.length) * 0.06;
  }

  dispose(): void {
    this.rig.dispose();
    disposeGeometries(this.group);
    this.group.traverse((node) => {
      if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshBasicMaterial) {
        node.material.dispose();
      }
    });
    this.group.removeFromParent();
  }
}

export class BalloonScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 100);
  private readonly stage = new THREE.Group();
  private floor: THREE.Mesh | null = null;
  private slots = new Map<string, Slot>();
  private confetti: Confetti[] = [];
  private readonly confettiGeometry = new THREE.PlaneGeometry(0.07, 0.11);
  private readonly background: THREE.Group = new THREE.Group();
  private view: HostView | null = null;
  private frame = 0;
  private last = performance.now();
  private width = 1;
  private height = 1;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly onLabels: (labels: LabelPosition[]) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    addStudioLights(this.scene);
    this.scene.add(this.stage, this.background);
    this.buildBackground();
    this.loop = this.loop.bind(this);
    this.frame = requestAnimationFrame(this.loop);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.fitCamera();
  }

  /** Rebuilds the stage when the set of players (or their look) changes. */
  setPlayers(players: readonly ScenePlayer[]): void {
    const signature = (p: ScenePlayer) => `${p.avatar}|${p.color}`;
    const wanted = new Map(players.map((p) => [p.id, p]));
    for (const [id, slot] of this.slots) {
      const next = wanted.get(id);
      if (!next || signature(next) !== signature(slot.player)) {
        slot.dispose();
        this.slots.delete(id);
      }
    }
    const ordered = new Map<string, Slot>();
    players.forEach((player, index) => {
      const slot = this.slots.get(player.id) ?? new Slot(player, (index * 0.37) % 1);
      ordered.set(player.id, slot);
      this.stage.add(slot.group);
    });
    this.slots = ordered;
    this.layout();
    if (this.view) this.setView(this.view);
  }

  setView(view: HostView): void {
    this.view = view;
    for (const info of view.players) {
      const slot = this.slots.get(info.playerId);
      if (!slot) continue;
      if (slot.lastPopped !== null && info.popped > slot.lastPopped) {
        slot.pop();
        this.burst(slot);
      }
      if (slot.lastTotal !== null && info.totalPumps > slot.lastTotal) slot.stroke();
      slot.lastTotal = info.totalPumps;
      slot.lastPopped = info.popped;
      slot.setFill(info.needed > 0 ? info.pumps / info.needed : 0);
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    for (const slot of this.slots.values()) slot.dispose();
    this.slots.clear();
    for (const piece of this.confetti) {
      (piece.mesh.material as THREE.Material).dispose();
    }
    this.confettiGeometry.dispose();
    disposeGeometries(this.scene);
    this.renderer.dispose();
  }

  private layout(): void {
    const count = Math.max(1, this.slots.size);
    let index = 0;
    for (const slot of this.slots.values()) {
      slot.group.position.set((index - (count - 1) / 2) * SLOT_WIDTH, 0, 0);
      index += 1;
    }
    if (this.floor) {
      this.floor.geometry.dispose();
      this.stage.remove(this.floor);
    }
    const radius = (count * SLOT_WIDTH) / 2 + 0.9;
    this.floor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 0.08, 0.1, 64),
      toon("#2a1a55"),
    );
    this.floor.scale.z = Math.min(1, 2.6 / radius);
    this.floor.position.y = 0;
    this.stage.add(this.floor);
    this.fitCamera();
  }

  private fitCamera(): void {
    const count = Math.max(1, this.slots.size);
    const needWidth = count * SLOT_WIDTH + 0.4;
    const needHeight = 2.3;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(needHeight / (2 * tan), needWidth / (2 * tan * this.camera.aspect));
    this.camera.position.set(0, 1.2 + distance * 0.1, distance);
    this.camera.lookAt(0, 0.9, 0);
    this.camera.updateProjectionMatrix();
  }

  private buildBackground(): void {
    const colors = ["#ff2e93", "#00e5ff", "#ffd60a", "#8b5cf6", "#b6ff3b"];
    for (let i = 0; i < 14; i++) {
      const balloon = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 18, 14),
        toon(colors[i % colors.length] ?? "#ffffff", 0.55),
      );
      balloon.scale.set(1, 1.15, 1);
      balloon.position.set(
        (Math.random() - 0.5) * 22,
        Math.random() * 8 - 1,
        -7 - Math.random() * 5,
      );
      balloon.userData.speed = 0.25 + Math.random() * 0.35;
      this.background.add(balloon);
    }
  }

  private burst(slot: Slot): void {
    const origin = slot.balloonCenter;
    const palette = [slot.player.color, ...CONFETTI_COLORS];
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(
        this.confettiGeometry,
        new THREE.MeshBasicMaterial({
          color: palette[i % palette.length] ?? "#ffffff",
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      mesh.position.copy(origin);
      const direction = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.2,
        Math.random() - 0.5,
      ).normalize();
      this.confetti.push({
        mesh,
        velocity: direction.multiplyScalar(2.5 + Math.random() * 2.5),
        spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12),
        life: 1.4 + Math.random() * 0.5,
      });
      this.scene.add(mesh);
    }
  }

  private moods(): void {
    const view = this.view;
    for (const [id, slot] of this.slots) {
      if (!view || view.phase === "ready") slot.rig.mood = "idle";
      else if (view.phase === "playing") slot.rig.mood = slot.pumping ? "pump" : "idle";
      else if (view.winnerIds.length === 0) slot.rig.mood = "idle";
      else slot.rig.mood = view.winnerIds.includes(id) ? "cheer" : "sad";
    }
  }

  private loop(now: number): void {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.moods();
    for (const slot of this.slots.values()) slot.update(dt);
    this.updateConfetti(dt);
    for (const balloon of this.background.children) {
      balloon.position.y += dt * (balloon.userData.speed as number);
      balloon.position.x += Math.sin(now / 1500 + balloon.id) * dt * 0.1;
      if (balloon.position.y > 9) balloon.position.y = -2;
    }
    this.renderer.render(this.scene, this.camera);
    this.emitLabels();
    this.frame = requestAnimationFrame(this.loop);
  }

  private updateConfetti(dt: number): void {
    this.confetti = this.confetti.filter((piece) => {
      piece.life -= dt;
      if (piece.life <= 0) {
        piece.mesh.removeFromParent();
        (piece.mesh.material as THREE.Material).dispose();
        return false;
      }
      piece.velocity.y -= 5 * dt;
      piece.velocity.multiplyScalar(1 - dt * 1.2);
      piece.mesh.position.addScaledVector(piece.velocity, dt);
      piece.mesh.rotation.x += piece.spin.x * dt;
      piece.mesh.rotation.y += piece.spin.y * dt;
      (piece.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, piece.life * 2);
      return true;
    });
  }

  private emitLabels(): void {
    const point = new THREE.Vector3();
    const labels: LabelPosition[] = [];
    for (const [id, slot] of this.slots) {
      point.set(0.15, 0, 0.9).applyMatrix4(slot.group.matrixWorld);
      point.project(this.camera);
      labels.push({
        id,
        x: ((point.x + 1) / 2) * this.width,
        y: ((1 - point.y) / 2) * this.height,
      });
    }
    this.onLabels(labels);
  }
}
