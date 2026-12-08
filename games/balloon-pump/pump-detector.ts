/*
 * Turns raw accelerometer samples into pump strokes.
 *
 * The phone can be held in any orientation (the game suggests sideways), so we never
 * assume an axis: gravity is estimated with a slow low-pass filter, and only the part
 * of the movement along gravity (up/down in the real world) is kept. One stroke is a
 * full down-and-up cycle: the vertical acceleration must swing past -threshold and then
 * past +threshold (or the other way around). Pure and framework-free, so it is testable.
 */

export interface MotionSample {
  /** `accelerationIncludingGravity` in m/s². */
  x: number;
  y: number;
  z: number;
  /** Timestamp in ms. */
  t: number;
}

export interface PumpDetectorOptions {
  /** Vertical acceleration (m/s²) a stroke must reach both ways. */
  threshold: number;
  /** Minimum time between two strokes (ms). */
  minIntervalMs: number;
  /** Time constant of the gravity estimate (ms). Longer than one stroke. */
  gravityTauMs: number;
  /** Time constant of the noise filter (ms). */
  smoothTauMs: number;
}

export const DEFAULT_PUMP_OPTIONS: PumpDetectorOptions = {
  threshold: 6,
  minIntervalMs: 170,
  gravityTauMs: 450,
  smoothTauMs: 35,
};

export interface PumpDetector {
  /** Feeds one sample. Returns true when it completes a stroke. */
  push(sample: MotionSample): boolean;
  /** Smoothed vertical acceleration of the last sample (m/s²), for a "force meter". */
  readonly vertical: number;
  reset(): void;
}

type Swing = "up" | "down" | null;

function blend(previous: number, next: number, dtMs: number, tauMs: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, dtMs) / tauMs);
  return previous + (next - previous) * alpha;
}

export function createPumpDetector(options: Partial<PumpDetectorOptions> = {}): PumpDetector {
  const o = { ...DEFAULT_PUMP_OPTIONS, ...options };
  let gravity: [number, number, number] | null = null;
  let lastT = 0;
  let vertical = 0;
  let swing: Swing = null;
  let lastStrokeAt = -Infinity;

  return {
    get vertical() {
      return vertical;
    },
    reset() {
      gravity = null;
      vertical = 0;
      swing = null;
      lastStrokeAt = -Infinity;
    },
    push({ x, y, z, t }) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false;
      if (!gravity) {
        gravity = [x, y, z];
        lastT = t;
        return false;
      }
      const dt = t - lastT;
      lastT = t;
      gravity = [
        blend(gravity[0], x, dt, o.gravityTauMs),
        blend(gravity[1], y, dt, o.gravityTauMs),
        blend(gravity[2], z, dt, o.gravityTauMs),
      ];
      const norm = Math.hypot(...gravity);
      if (norm < 1) return false;
      // Linear acceleration projected on the gravity direction = up/down movement.
      const projected =
        ((x - gravity[0]) * gravity[0] +
          (y - gravity[1]) * gravity[1] +
          (z - gravity[2]) * gravity[2]) /
        norm;
      vertical = blend(vertical, projected, dt, o.smoothTauMs);

      let stroke = false;
      if (vertical > o.threshold && swing !== "up") {
        stroke = swing === "down" && t - lastStrokeAt >= o.minIntervalMs;
        swing = "up";
      } else if (vertical < -o.threshold && swing !== "down") {
        swing = "down";
      }
      if (stroke) lastStrokeAt = t;
      return stroke;
    },
  };
}
