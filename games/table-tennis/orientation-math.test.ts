import { describe, expect, it } from "vitest";
import {
  conjugate,
  fromDeviceOrientation,
  fromTip,
  multiply,
  relativeTo,
  toTilt,
} from "./orientation-math";
import type { Quat } from "./types";

const close = (a: Quat, b: Quat) => {
  // q and -q are the same rotation.
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  a.forEach((v, i) => expect(v).toBeCloseTo(sign * (b[i] ?? 0), 6));
};

describe("fromDeviceOrientation", () => {
  it("is the identity when lying flat facing north", () => {
    close(fromDeviceOrientation(0, 0, 0), [0, 0, 0, 1]);
  });

  it("rotates about z for alpha", () => {
    const s = Math.sin(Math.PI / 4);
    close(fromDeviceOrientation(90, 0, 0), [0, 0, s, s]);
  });

  it("rotates about x for beta and y for gamma", () => {
    const s = Math.sin(Math.PI / 4);
    close(fromDeviceOrientation(0, 90, 0), [s, 0, 0, s]);
    close(fromDeviceOrientation(0, 0, 90), [0, s, 0, s]);
  });

  it("composes Rz * Rx * Ry", () => {
    const q = fromDeviceOrientation(30, 40, 50);
    const qz = fromDeviceOrientation(30, 0, 0);
    const qx = fromDeviceOrientation(0, 40, 0);
    const qy = fromDeviceOrientation(0, 0, 50);
    close(q, multiply(multiply(qz, qx), qy));
  });
});

describe("relativeTo", () => {
  it("is the identity at the neutral pose", () => {
    const q0 = fromDeviceOrientation(123, 87, -12);
    close(relativeTo(q0, q0), [0, 0, 0, 1]);
  });

  it("measures rotations in the phone frame at neutral", () => {
    const q0 = fromDeviceOrientation(200, 80, 10);
    // Lean the top of the phone 20 degrees after the neutral pose.
    const turn = fromTip((20 * Math.PI) / 180, 0);
    const q = multiply(q0, turn);
    close(relativeTo(q0, q), turn);
    close(multiply(q0, conjugate(q0)), [0, 0, 0, 1]);
  });
});

describe("toTilt", () => {
  const deg = Math.PI / 180;

  it("recovers the lean and the forward angle of the top from the pad quaternion", () => {
    const tilt = toTilt(fromTip(25 * deg, 60 * deg));
    expect(tilt.lateral).toBeCloseTo(25, 4);
    expect(tilt.forward).toBeCloseTo(60, 4);
  });

  it("reads the top leaning right as positive and ignores a twist around the length", () => {
    // Top towards the right edge of the screen = negative rotation around the phone's z.
    expect(
      toTilt(multiply([0, 0, Math.sin(-0.2), Math.cos(-0.2)], [0, 0, 0, 1])).lateral,
    ).toBeGreaterThan(20);
    const twist = toTilt([0, Math.sin(0.4), 0, Math.cos(0.4)]);
    expect(twist.lateral).toBeCloseTo(0, 6);
    expect(twist.forward).toBeCloseTo(0, 6);
  });
});
