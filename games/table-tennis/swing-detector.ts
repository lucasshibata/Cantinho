/*
 * Turns raw accelerometer samples into racket swings.
 *
 * Gravity is estimated with a slow low-pass filter and removed, leaving the linear
 * acceleration of the hand. A swing is one burst of that acceleration above `threshold`;
 * it is reported as soon as the burst starts to fade (so the shot feels immediate), with
 * a `power` that grows with the peak. Works in any phone orientation. Pure and
 * framework-free, so it is testable.
 */

export interface MotionSample {
  /** `accelerationIncludingGravity` in m/s². */
  x: number;
  y: number;
  z: number;
  /** Timestamp in ms. */
  t: number;
}

export interface SwingDetectorOptions {
  /** Linear acceleration (m/s²) a swing must reach. A gentle wrist flick is enough. */
  threshold: number;
  /** Peak (m/s²) that counts as full power. */
  fullPower: number;
  /** Minimum time between two swings (ms). */
  minIntervalMs: number;
  /** Time constant of the gravity estimate (ms). */
  gravityTauMs: number;
  /** Time constant of the noise filter (ms). */
  smoothTauMs: number;
}

export const DEFAULT_SWING_OPTIONS: SwingDetectorOptions = {
  threshold: 8,
  fullPower: 22,
  minIntervalMs: 350,
  gravityTauMs: 450,
  smoothTauMs: 25,
};

export interface Swing {
  /** 0.2 .. 1 */
  power: number;
}

export interface SwingDetector {
  /** Feeds one sample. Returns the swing when this sample completes one. */
  push(sample: MotionSample): Swing | null;
  /** Smoothed linear acceleration of the last sample (m/s²), for a "force meter". */
  readonly level: number;
  reset(): void;
}

function blend(previous: number, next: number, dtMs: number, tauMs: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, dtMs) / tauMs);
  return previous + (next - previous) * alpha;
}

export function createSwingDetector(options: Partial<SwingDetectorOptions> = {}): SwingDetector {
  const o = { ...DEFAULT_SWING_OPTIONS, ...options };
  let gravity: [number, number, number] | null = null;
  let lastT = 0;
  let level = 0;
  let peak = 0;
  let tracking = false;
  /** After a swing, wait for the phone to calm down before arming again. */
  let armed = true;
  let lastSwingAt = -Infinity;

  return {
    get level() {
      return level;
    },
    reset() {
      gravity = null;
      level = 0;
      peak = 0;
      tracking = false;
      armed = true;
      lastSwingAt = -Infinity;
    },
    push({ x, y, z, t }) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
      if (!gravity) {
        gravity = [x, y, z];
        lastT = t;
        return null;
      }
      const dt = t - lastT;
      lastT = t;
      gravity = [
        blend(gravity[0], x, dt, o.gravityTauMs),
        blend(gravity[1], y, dt, o.gravityTauMs),
        blend(gravity[2], z, dt, o.gravityTauMs),
      ];
      const magnitude = Math.hypot(x - gravity[0], y - gravity[1], z - gravity[2]);
      level = blend(level, magnitude, dt, o.smoothTauMs);

      if (!armed) {
        if (level < o.threshold * 0.4) armed = true;
        return null;
      }
      const fading = tracking && level < peak * 0.85;
      if (level > o.threshold && !fading) {
        tracking = true;
        peak = Math.max(peak, level);
        return null;
      }
      // Below the threshold again, or already fading from the peak: the burst is over.
      if (tracking) {
        const power = Math.min(1, Math.max(0.2, peak / o.fullPower));
        tracking = false;
        peak = 0;
        armed = false;
        if (t - lastSwingAt >= o.minIntervalMs) {
          lastSwingAt = t;
          return { power };
        }
      }
      return null;
    },
  };
}
