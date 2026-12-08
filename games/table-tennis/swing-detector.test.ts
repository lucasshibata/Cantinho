import { describe, expect, it } from "vitest";
import { createSwingDetector } from "./swing-detector";
import type { Swing } from "./swing-detector";

const STEP_MS = 10;

/** Phone lying still (gravity on z) with a burst of extra acceleration along x. */
function run(
  detector: ReturnType<typeof createSwingDetector>,
  burst: { startMs: number; durationMs: number; amplitude: number },
  totalMs: number,
  t0 = 0,
): Swing[] {
  const swings: Swing[] = [];
  for (let t = 0; t <= totalMs; t += STEP_MS) {
    const inBurst = t >= burst.startMs && t < burst.startMs + burst.durationMs;
    // Triangular envelope so the burst rises and then fades, like a real swing.
    const phase = inBurst ? (t - burst.startMs) / burst.durationMs : 0;
    const envelope = inBurst ? 1 - Math.abs(phase * 2 - 1) : 0;
    const swing = detector.push({ x: burst.amplitude * envelope, y: 0, z: 9.8, t: t0 + t });
    if (swing) swings.push(swing);
  }
  return swings;
}

describe("createSwingDetector", () => {
  it("stays quiet while the phone is still", () => {
    const detector = createSwingDetector();
    expect(run(detector, { startMs: 0, durationMs: 0, amplitude: 0 }, 2_000)).toEqual([]);
  });

  it("ignores small movements", () => {
    const detector = createSwingDetector();
    expect(run(detector, { startMs: 500, durationMs: 200, amplitude: 5 }, 2_000)).toEqual([]);
  });

  it("detects one swing per burst", () => {
    const detector = createSwingDetector();
    const swings = run(detector, { startMs: 500, durationMs: 200, amplitude: 20 }, 2_000);
    expect(swings).toHaveLength(1);
  });

  it("reports more power for harder swings", () => {
    const soft = run(
      createSwingDetector(),
      { startMs: 500, durationMs: 200, amplitude: 12 },
      2_000,
    );
    const hard = run(
      createSwingDetector(),
      { startMs: 500, durationMs: 200, amplitude: 40 },
      2_000,
    );
    expect(soft[0]?.power).toBeLessThan(hard[0]?.power ?? 0);
    expect(hard[0]?.power).toBeLessThanOrEqual(1);
    expect(soft[0]?.power).toBeGreaterThanOrEqual(0.2);
  });

  it("detects a second swing after the phone calms down", () => {
    const detector = createSwingDetector();
    const first = run(detector, { startMs: 300, durationMs: 200, amplitude: 20 }, 1_500);
    const second = run(detector, { startMs: 300, durationMs: 200, amplitude: 20 }, 1_500, 1_510);
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
  });

  it("ignores non-finite samples", () => {
    const detector = createSwingDetector();
    expect(detector.push({ x: NaN, y: 0, z: 9.8, t: 0 })).toBeNull();
  });
});
