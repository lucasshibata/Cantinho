import type * as THREE from "three";
import type { CharacterKind } from "../catalog";
import { buildCharacter, type CharacterParts } from "./build";
import { disposeGeometries } from "./parts";

/**
 * idle: breathing and looking around. pump: holds a pump handle in front (call `pump()`
 * on every stroke). cheer: jumps with arms up. sad: head down, arms limp.
 */
export type Mood = "idle" | "pump" | "cheer" | "sad";

/** Length of one pump stroke animation (seconds). */
const STROKE_S = 0.28;
const ARM_REST = 0.22;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Animated character. Add `object` to a scene and call `update(dt)` every frame. */
export class CharacterRig {
  readonly object: THREE.Group;
  mood: Mood = "idle";
  private readonly parts: CharacterParts;
  private time: number;
  private stroke = 1;
  private nextBlink: number;
  private blink = 0;
  /** Smoothed pose weights so mood changes blend instead of snapping. */
  private weights: Record<Mood, number> = { idle: 1, pump: 0, cheer: 0, sad: 0 };

  constructor(kind: CharacterKind, outfit: THREE.ColorRepresentation, seed = Math.random()) {
    this.parts = buildCharacter(kind, outfit);
    this.object = this.parts.root;
    // Desynchronize characters standing side by side.
    this.time = seed * 10;
    this.nextBlink = this.time + 1 + seed * 3;
  }

  /** Starts one pump stroke (press down and back up). */
  pump(): void {
    this.stroke = 0;
  }

  /** 0 (handle up) to 1 (handle all the way down) during a stroke. */
  get pumpDepth(): number {
    return this.stroke >= 1 ? 0 : Math.sin(Math.PI * this.stroke);
  }

  update(dt: number): void {
    const step = Math.min(dt, 0.1);
    this.time += step;
    this.stroke = Math.min(1, this.stroke + step / STROKE_S);
    const blend = 1 - Math.exp(-step * 10);
    for (const mood of Object.keys(this.weights) as Mood[]) {
      this.weights[mood] = lerp(this.weights[mood], mood === this.mood ? 1 : 0, blend);
    }
    this.pose();
    this.updateBlink();
  }

  dispose(): void {
    disposeGeometries(this.object);
    this.object.removeFromParent();
  }

  private pose(): void {
    const { body, head, armL, armR, tail, root } = this.parts;
    const t = this.time;
    const w = this.weights;
    const depth = this.pumpDepth;
    const hop = Math.abs(Math.sin(t * 7));

    root.position.y = w.cheer * hop * 0.2;
    body.position.y = w.idle * Math.sin(t * 2.2) * 0.015 - w.pump * depth * 0.09 - w.sad * 0.03;
    body.scale.set(
      1 + w.pump * depth * 0.05,
      1 - w.pump * depth * 0.07 + w.cheer * (hop - 0.5) * 0.06,
      1,
    );
    body.rotation.x = w.pump * (0.12 + depth * 0.14) + w.sad * 0.1;

    head.rotation.set(
      w.sad * 0.38 - w.pump * 0.12 + w.idle * Math.sin(t * 0.9) * 0.05,
      w.idle * Math.sin(t * 0.6) * 0.25,
      w.idle * Math.sin(t * 1.3) * 0.06 + w.cheer * Math.sin(t * 7) * 0.12,
    );

    // Arms: rotation.z opens them sideways, rotation.x swings them forward (negative).
    const sway = Math.sin(t * 2.2) * 0.05;
    for (const [arm, side] of [
      [armL, 1],
      [armR, -1],
    ] as const) {
      arm.rotation.z =
        side *
        (w.idle * (ARM_REST + sway) +
          w.pump * 0.12 +
          w.cheer * (2.5 + Math.sin(t * 14) * 0.15) +
          w.sad * 0.08);
      arm.rotation.x = w.pump * (-1.35 + depth * 0.55) + w.sad * 0.12;
    }

    if (tail)
      tail.rotation.y = Math.sin(t * (3 + w.cheer * 6)) * (0.35 + w.cheer * 0.3) * (1 - w.sad);
  }

  private updateBlink(): void {
    if (this.time >= this.nextBlink) {
      this.blink = 1;
      this.nextBlink = this.time + 2.2 + Math.random() * 2.8;
    }
    this.blink = Math.max(0, this.blink - 0.12);
    const open = this.blink > 0.4 ? 0.12 : 1;
    for (const eye of this.parts.eyes) eye.scale.y = open;
  }
}

export function createCharacter(
  kind: CharacterKind,
  outfit: THREE.ColorRepresentation,
  seed?: number,
): CharacterRig {
  return new CharacterRig(kind, outfit, seed);
}
