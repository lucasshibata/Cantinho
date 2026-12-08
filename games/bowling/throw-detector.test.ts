import { describe, expect, it } from "vitest";
import { createThrowDetector } from "./throw-detector";

const STEP_MS = 10;

/** Phone resting (gravity on z), then a burst of acceleration along x with a wrist twist. */
function swing(
  detector: ReturnType<typeof createThrowDetector>,
  opts: { amplitude: number; twist: number; restMs?: number; burstMs?: number; afterMs?: number },
): void {
  const { amplitude, twist, restMs = 600, burstMs = 250, afterMs = 60 } = opts;
  const total = restMs + burstMs + afterMs;
  for (let t = 0; t <= total; t += STEP_MS) {
    const inBurst = t >= restMs && t < restMs + burstMs;
    const phase = inBurst ? (t - restMs) / burstMs : 0;
    const envelope = inBurst ? 1 - Math.abs(phase * 2 - 1) : 0;
    detector.push({ x: amplitude * envelope, y: 0, z: 9.8, twist: twist * envelope, t });
  }
}

describe("createThrowDetector", () => {
  it("reads a minimal power when the phone barely moves", () => {
    const detector = createThrowDetector();
    detector.mark();
    swing(detector, { amplitude: 0, twist: 0 });
    const reading = detector.release();
    expect(reading.power).toBeCloseTo(0.12, 2);
    expect(reading.spin).toBeCloseTo(0, 2);
  });

  it("gives more power to harder swings", () => {
    const power = (amplitude: number): number => {
      const detector = createThrowDetector();
      detector.mark();
      swing(detector, { amplitude, twist: 0 });
      return detector.release().power;
    };
    expect(power(30)).toBeGreaterThan(power(12));
    expect(power(12)).toBeGreaterThan(power(6));
    expect(power(60)).toBeLessThanOrEqual(1);
  });

  it("turns the wrist twist into spin with the right sign", () => {
    const spin = (twist: number): number => {
      const detector = createThrowDetector();
      detector.mark();
      swing(detector, { amplitude: 25, twist });
      return detector.release().spin;
    };
    expect(spin(500)).toBeGreaterThan(0.3);
    expect(spin(-500)).toBeLessThan(-0.3);
    expect(spin(5000)).toBeLessThanOrEqual(1);
    expect(spin(-5000)).toBeGreaterThanOrEqual(-1);
  });

  it("can flip the spin direction", () => {
    const detector = createThrowDetector({ spinSign: -1 });
    detector.mark();
    swing(detector, { amplitude: 25, twist: 500 });
    expect(detector.release().spin).toBeLessThan(-0.3);
  });

  it("ignores motion from before the button was pressed", () => {
    const detector = createThrowDetector();
    swing(detector, { amplitude: 40, twist: 0, afterMs: 0 });
    detector.mark();
    for (let t = 2_000; t < 3_000; t += STEP_MS) detector.push({ x: 0, y: 0, z: 9.8, twist: 0, t });
    expect(detector.release().power).toBeCloseTo(0.12, 2);
  });

  it("ignores non-finite samples", () => {
    const detector = createThrowDetector();
    detector.push({ x: NaN, y: 0, z: 9.8, twist: 0, t: 0 });
    expect(detector.release().power).toBeCloseTo(0.12, 2);
  });
});
