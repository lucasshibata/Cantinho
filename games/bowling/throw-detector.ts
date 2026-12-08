/*
 * Measures a bowling throw from raw accelerometer / gyroscope samples.
 *
 * The player holds a button, swings the phone like a bowling ball and lets go of the button.
 * While the sensors run we keep the last moments of motion; at release we read the hardest
 * burst of acceleration (power) and the wrist twist around the phone's long axis (spin).
 * Gravity is removed with a slow low-pass filter, so it works in any grip. Pure and
 * framework-free, so it is testable.
 */

export interface ThrowSample {
  /** `accelerationIncludingGravity` in m/s². */
  x: number;
  y: number;
  z: number;
  /** Rotation around the phone's long axis in deg/s (`rotationRate.gamma`), 0 if unknown. */
  twist: number;
  /** Timestamp in ms. */
  t: number;
}

export interface ThrowReading {
  /** 0 .. 1 */
  power: number;
  /** -1 .. 1 */
  spin: number;
  /** Strongest linear acceleration seen (m/s²). */
  peak: number;
}

export interface ThrowDetectorOptions {
  /** Peak (m/s²) below which the throw is as weak as it gets. */
  minPeak: number;
  /** Peak (m/s²) that counts as full power. */
  fullPeak: number;
  /** Twist speed (deg/s) that counts as full spin. */
  fullTwist: number;
  /** How far back from the release the swing is measured (ms). */
  windowMs: number;
  /** Weakest power reported (a limp throw still rolls). */
  minPower: number;
  /** Time constant of the gravity estimate (ms). */
  gravityTauMs: number;
  /** Time constant of the noise filter (ms). */
  smoothTauMs: number;
  /** Flips the spin direction, in case a device reports the twist the other way around. */
  spinSign: 1 | -1;
}

export const DEFAULT_THROW_OPTIONS: ThrowDetectorOptions = {
  minPeak: 4,
  fullPeak: 20,
  fullTwist: 450,
  windowMs: 450,
  minPower: 0.12,
  gravityTauMs: 450,
  smoothTauMs: 30,
  spinSign: 1,
};

export interface ThrowDetector {
  push(sample: ThrowSample): void;
  /** Forgets earlier motion: call when the player presses the button. */
  mark(): void;
  /** Measures the swing that ends now (at the latest sample). */
  release(): ThrowReading;
  /** Smoothed linear acceleration of the last sample (m/s²), for a "force meter". */
  readonly level: number;
}

interface Entry {
  t: number;
  level: number;
  twist: number;
}

function blend(previous: number, next: number, dtMs: number, tauMs: number): number {
  const alpha = 1 - Math.exp(-Math.max(0, dtMs) / tauMs);
  return previous + (next - previous) * alpha;
}

export function createThrowDetector(options: Partial<ThrowDetectorOptions> = {}): ThrowDetector {
  const o = { ...DEFAULT_THROW_OPTIONS, ...options };
  let gravity: [number, number, number] | null = null;
  let lastT = 0;
  let level = 0;
  let entries: Entry[] = [];

  return {
    get level() {
      return level;
    },
    mark() {
      entries = [];
    },
    push({ x, y, z, twist, t }) {
      if (![x, y, z, twist, t].every(Number.isFinite)) return;
      if (!gravity) {
        gravity = [x, y, z];
        lastT = t;
        return;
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
      entries.push({ t, level, twist });
      const oldest = t - o.windowMs * 2;
      if (entries[0] && entries[0].t < oldest) entries = entries.filter((e) => e.t >= oldest);
    },
    release() {
      const now = lastT;
      const recent = entries.filter((e) => e.t >= now - o.windowMs);
      let peak = 0;
      let peakAt = now;
      for (const e of recent) {
        if (e.level > peak) {
          peak = e.level;
          peakAt = e.t;
        }
      }
      const power = Math.min(
        1,
        Math.max(o.minPower, (peak - o.minPeak) / (o.fullPeak - o.minPeak)),
      );
      // The twist that matters is the one around the moment the ball leaves the hand.
      const around = recent.filter((e) => Math.abs(e.t - peakAt) <= o.windowMs / 3);
      const twist = around.length ? around.reduce((sum, e) => sum + e.twist, 0) / around.length : 0;
      const spin = Math.min(1, Math.max(-1, (twist / o.fullTwist) * o.spinSign));
      return { power, spin, peak };
    },
  };
}
