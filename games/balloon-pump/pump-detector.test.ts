import { describe, expect, it } from "vitest";
import { createPumpDetector, type MotionSample } from "./pump-detector";

const G = 9.81;
const HZ = 60;

/**
 * Simulated phone held with gravity on `axis`, moved up and down as a sine of
 * `amplitude` m/s² at `freq` strokes per second, for `seconds`.
 */
function samples({
  amplitude,
  freq,
  seconds,
  axis = "x",
  startStill = 1,
}: {
  amplitude: number;
  freq: number;
  seconds: number;
  axis?: "x" | "y" | "z";
  startStill?: number;
}): MotionSample[] {
  const out: MotionSample[] = [];
  const total = (seconds + startStill) * HZ;
  for (let i = 0; i < total; i++) {
    const t = (i / HZ) * 1000;
    const moving = i >= startStill * HZ;
    const vertical = moving
      ? amplitude * Math.sin(2 * Math.PI * freq * ((i - startStill * HZ) / HZ))
      : 0;
    const value = G + vertical;
    out.push({
      x: axis === "x" ? value : 0.2,
      y: axis === "y" ? value : 0.1,
      z: axis === "z" ? value : -0.3,
      t,
    });
  }
  return out;
}

function count(input: MotionSample[]): number {
  const detector = createPumpDetector();
  return input.filter((sample) => detector.push(sample)).length;
}

describe("pump detector", () => {
  it("counts one stroke per up-and-down cycle", () => {
    const strokes = count(samples({ amplitude: 14, freq: 2, seconds: 5 }));
    expect(strokes).toBeGreaterThanOrEqual(8);
    expect(strokes).toBeLessThanOrEqual(10);
  });

  it("works whatever axis gravity is on (phone sideways or upright)", () => {
    for (const axis of ["x", "y", "z"] as const) {
      const strokes = count(samples({ amplitude: 14, freq: 2, seconds: 5, axis }));
      expect(strokes, axis).toBeGreaterThanOrEqual(8);
    }
  });

  it("ignores a phone lying still or gently shaking", () => {
    expect(count(samples({ amplitude: 0, freq: 2, seconds: 3 }))).toBe(0);
    expect(count(samples({ amplitude: 3, freq: 2, seconds: 3 }))).toBe(0);
  });

  it("caps the stroke rate", () => {
    // 12 "strokes" per second is faster than the minimum interval allows.
    const strokes = count(samples({ amplitude: 25, freq: 12, seconds: 2 }));
    expect(strokes).toBeLessThanOrEqual(2 / 0.17 + 1);
  });

  it("skips invalid readings", () => {
    const detector = createPumpDetector();
    expect(detector.push({ x: Number.NaN, y: 0, z: 0, t: 0 })).toBe(false);
  });
});
