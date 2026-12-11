import { describe, expect, it } from "vitest";
import {
  LATERAL_FULL_TILT_DEG,
  PADDLE_HOME_BEHIND_END,
  PADDLE_HOME_HEIGHT,
  PADDLE_MAX_BEHIND_END,
  PADDLE_MAX_LATERAL,
  SWING_FORWARD_REACH,
  TABLE_LENGTH,
} from "./config";
import { quatFromAxisAngle, quatMul, quatRotate } from "./math";
import {
  createPaddleState,
  displayPose,
  paddleNormal,
  phoneToPaddleQuat,
  resetPaddle,
  setPoseTarget,
  twistAngle,
  updatePaddle,
} from "./paddle";
import type { PaddleState, Quat, Side } from "./types";

const DT = 1 / 120;

/** Runs the paddle for a while with a constant phone quaternion. */
function settle(
  side: Side,
  q: Quat,
  a: [number, number, number] | null = null,
  steps = 120,
): PaddleState {
  const paddle = createPaddleState(side);
  setPoseTarget(paddle, q, a);
  for (let i = 0; i < steps; i++) updatePaddle(paddle, side, null, DT);
  return paddle;
}

const IDENTITY: Quat = [0, 0, 0, 1];
const END = TABLE_LENGTH / 2;

describe("phone -> paddle mapping", () => {
  it("the neutral phone gives the neutral paddle facing the net, for both sides", () => {
    for (const side of [0, 1] as const) {
      const paddle = settle(side, IDENTITY);
      const n = paddleNormal(paddle.pose.quat);
      const toward = side === 0 ? 1 : -1;
      expect(n[0]).toBeCloseTo(toward, 5);
      expect(Math.abs(n[1]) + Math.abs(n[2])).toBeLessThan(1e-6);
      expect(paddle.pose.pos[0]).toBeCloseTo(-toward * (END + PADDLE_HOME_BEHIND_END), 5);
      expect(paddle.pose.pos[1]).toBeCloseTo(PADDLE_HOME_HEIGHT, 5);
      expect(paddle.pose.pos[2]).toBeCloseTo(0, 5);
      // The handle (local -Y) points down.
      expect(quatRotate(paddle.pose.quat, [0, -1, 0])[1]).toBeCloseTo(-1, 5);
    }
  });

  it("leaning the top of the phone to the right moves the paddle to the player's right", () => {
    // Top of the phone towards the right of the screen = negative rotation around the phone's +z.
    const right = quatFromAxisAngle([0, 0, 1], -0.4);
    const side0 = settle(0, right);
    const side1 = settle(1, right);
    // Side 0 looks along +X: its right is +Z. Side 1 looks along -X: its right is -Z.
    expect(side0.pose.pos[2]).toBeGreaterThan(0.5);
    expect(side1.pose.pos[2]).toBeLessThan(-0.5);
    expect(side0.pose.pos[2]).toBeCloseTo(-side1.pose.pos[2], 5);
    // The face aims a little that way.
    expect(paddleNormal(side0.pose.quat)[2]).toBeGreaterThan(0.05);
    expect(paddleNormal(side1.pose.quat)[2]).toBeLessThan(-0.05);
    // Leaning left is the mirror image.
    const left = settle(0, quatFromAxisAngle([0, 0, 1], 0.4));
    expect(left.pose.pos[2]).toBeCloseTo(-side0.pose.pos[2], 5);
  });

  it("reaches the full lateral reach at LATERAL_FULL_TILT_DEG and stays still in the dead zone", () => {
    const deg = Math.PI / 180;
    const full = settle(0, quatFromAxisAngle([0, 0, 1], -LATERAL_FULL_TILT_DEG * deg));
    expect(full.pose.pos[2]).toBeCloseTo(PADDLE_MAX_LATERAL, 5);
    // Half the lean (past the dead zone) is roughly half the reach: linear response.
    const half = settle(0, quatFromAxisAngle([0, 0, 1], -(LATERAL_FULL_TILT_DEG / 2) * deg));
    expect(half.pose.pos[2]).toBeGreaterThan(PADDLE_MAX_LATERAL * 0.4);
    expect(half.pose.pos[2]).toBeLessThan(PADDLE_MAX_LATERAL * 0.55);
    expect(settle(0, quatFromAxisAngle([0, 0, 1], -1 * deg)).pose.pos[2]).toBe(0);
  });

  it("twisting the phone around its length does not move the paddle", () => {
    const twist = settle(0, quatFromAxisAngle([0, 1, 0], -0.6));
    expect(twist.pose.pos[2]).toBeCloseTo(0, 6);
    expect(twist.pose.pos[0]).toBeCloseTo(createPaddleState(0).pose.pos[0], 6);
  });

  it("twisting the phone turns the paddle on screen around its handle, but not the hitting face", () => {
    for (const side of [0, 1] as const) {
      const toward = side === 0 ? 1 : -1;
      // Sideways grip (90 degrees) and backhand (screen turned away, ~180 degrees).
      for (const angle of [Math.PI / 2, -Math.PI / 2, Math.PI * 0.95]) {
        const paddle = settle(side, quatFromAxisAngle([0, 1, 0], angle));
        expect(paddle.twist).toBeCloseTo(angle, 3);
        // Physics: the face still points at the net.
        expect(paddleNormal(paddle.pose.quat)[0] * toward).toBeGreaterThan(0.99);
        // TV: the drawn blade is turned by the twist around the vertical handle.
        const drawn = paddleNormal(displayPose(paddle).quat);
        expect(drawn[0] * toward).toBeCloseTo(Math.cos(angle), 3);
        expect(drawn[1]).toBeCloseTo(0, 5);
      }
    }
    // Leaning or swinging the tip barely changes the twist.
    const lean = quatFromAxisAngle([0, 0, 1], -0.3);
    const forward = quatFromAxisAngle([1, 0, 0], -1.2);
    // (Combined lean + swing reads as a small twist in a swing-twist split: visual only.)
    expect(Math.abs(twistAngle(quatMul(forward, lean)))).toBeLessThan(0.25);
    const twist = quatFromAxisAngle([0, 1, 0], 1);
    expect(twistAngle(quatMul(forward, twist))).toBeCloseTo(1, 6);
  });

  it("pointing the top forward pushes the paddle towards the net without dragging it sideways", () => {
    // The top moving away from the player is a negative rotation around the phone's +x.
    const forward = quatFromAxisAngle([1, 0, 0], -Math.PI / 2);
    for (const side of [0, 1] as const) {
      const paddle = settle(side, forward);
      const toward = side === 0 ? 1 : -1;
      const home = createPaddleState(side).pose.pos[0];
      expect((paddle.pose.pos[0] - home) * toward).toBeCloseTo(SWING_FORWARD_REACH, 5);
      expect(paddle.pose.pos[2]).toBeCloseTo(0, 6);
      // The face keeps facing the net.
      expect(paddleNormal(paddle.pose.quat)[0] * toward).toBeGreaterThan(0.95);
    }
    // Pointing forward AND leaning right keeps the same sideways position as only leaning.
    const lean = quatFromAxisAngle([0, 0, 1], -0.3);
    const swingLean = quatMul(forward, lean);
    expect(settle(0, swingLean).pose.pos[2]).toBeCloseTo(settle(0, lean).pose.pos[2], 5);
  });

  it("clamps the paddle to its own side", () => {
    for (const side of [0, 1] as const) {
      const toward = side === 0 ? 1 : -1;
      const far = settle(side, quatFromAxisAngle([0, 0, 1], -1.4));
      expect(Math.abs(far.pose.pos[2])).toBeCloseTo(PADDLE_MAX_LATERAL, 5);
      const back = settle(side, quatFromAxisAngle([1, 0, 0], 1.4));
      expect(back.pose.pos[0] * toward).toBeCloseTo(
        -(END + PADDLE_HOME_BEHIND_END + SWING_FORWARD_REACH / 2),
        5,
      );
      expect(back.pose.pos[0] * toward).toBeGreaterThanOrEqual(-(END + PADDLE_MAX_BEHIND_END));
    }
  });

  it("follows the height of an incoming ball and returns home otherwise", () => {
    const paddle = createPaddleState(0);
    const ball = {
      pos: [-0.8, 0.4, 0] as [number, number, number],
      vel: [-3, 0, 0] as [number, number, number],
      lastHitBy: 1 as Side,
    };
    for (let i = 0; i < 120; i++) updatePaddle(paddle, 0, ball, DT);
    expect(paddle.pose.pos[1]).toBeCloseTo(0.4, 2);
    for (let i = 0; i < 240; i++) updatePaddle(paddle, 0, null, DT);
    expect(paddle.pose.pos[1]).toBeCloseTo(PADDLE_HOME_HEIGHT, 2);
  });

  it("measures blade velocity from the swing, the phone acceleration and sideways motion", () => {
    // Pushing the phone forward is negative device z: it speeds the blade towards the net.
    const pushed = settle(0, IDENTITY, [0, 0, -60], 4);
    expect(pushed.vel[0]).toBeGreaterThan(2);
    const pushed1 = settle(1, IDENTITY, [0, 0, -60], 4);
    expect(pushed1.vel[0]).toBeLessThan(-2);
    // A quick swing of the tip forward gives a strong blade speed towards the net.
    const swing = settle(0, quatFromAxisAngle([1, 0, 0], -Math.PI / 2), null, 4);
    expect(swing.vel[0]).toBeGreaterThan(4);
    // Once the phone stops, the swing fades.
    const still = settle(0, quatFromAxisAngle([1, 0, 0], -Math.PI / 2), null, 240);
    expect(Math.abs(still.vel[0])).toBeLessThan(0.1);
    // A sideways lean gives lateral speed.
    const paddle = createPaddleState(0);
    setPoseTarget(paddle, quatFromAxisAngle([0, 0, 1], -0.4), null);
    for (let i = 0; i < 3; i++) updatePaddle(paddle, 0, null, DT);
    expect(paddle.vel[2]).toBeGreaterThan(1);
  });

  it("recalibrate snaps back to neutral", () => {
    const paddle = settle(0, quatFromAxisAngle([0, 0, 1], -0.4));
    resetPaddle(paddle, 0);
    expect(paddle.pose.pos[2]).toBe(0);
    expect(paddle.vel).toEqual([0, 0, 0]);
    expect(paddle.phoneQuat).toEqual(IDENTITY);
    expect(phoneToPaddleQuat(0, IDENTITY)[3]).toBeCloseTo(1, 6);
  });
});
