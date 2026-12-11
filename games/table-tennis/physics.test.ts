import { describe, expect, it } from "vitest";
import {
  TABLE_WIDTH,
  BALL_RADIUS,
  GRAVITY,
  MAX_HIT_SPEED,
  MIN_HIT_SPEED,
  NET_HEIGHT,
  PHYSICS_DT,
  TABLE_LENGTH,
  TABLE_RESTITUTION,
} from "./config";
import { predictFlight, stepWorld } from "./physics";
import type { PhysicsHooks } from "./physics";
import { createInitialState } from "./rules";
import { makePlayer } from "@party-games/game-sdk/testing";
import type { Side, State, Vec3 } from "./types";

function rally(): State {
  const s = createInitialState([makePlayer("a"), makePlayer("b")]);
  s.phase = "rally";
  s.ball.lastHitBy = 0;
  return s;
}

/** Runs the world for `seconds`; stops early when `stop()` is true. */
function run(
  s: State,
  seconds: number,
  hooks: PhysicsHooks = {},
  stop: () => boolean = () => false,
): void {
  for (let t = 0; t < seconds && !stop(); t += PHYSICS_DT) stepWorld(s, PHYSICS_DT, hooks);
}

describe("stepWorld", () => {
  it("runs fixed steps and keeps the remainder", () => {
    const s = rally();
    expect(stepWorld(s, PHYSICS_DT * 2.5)).toBe(2);
    expect(stepWorld(s, PHYSICS_DT * 0.5)).toBe(1);
    expect(s.steps).toBe(3);
    expect(s.simTime).toBeCloseTo(3 * PHYSICS_DT, 9);
  });

  it("never simulates more than MAX_FRAME_TIME at once", () => {
    const s = rally();
    expect(stepWorld(s, 5)).toBe(12);
  });

  it("free fall takes sqrt(2h/g)", () => {
    const s = rally();
    s.ball.pos = [0.5, 1, TABLE_WIDTH / 2 + 0.15]; // outside the table (z), so it never bounces
    s.ball.vel = [0, 0, 0];
    let t = 0;
    while (s.ball.pos[1] > 0 && t < 2) {
      stepWorld(s, PHYSICS_DT);
      t += PHYSICS_DT;
    }
    // Drag slows it a little (5%/s), so it is slightly later than the vacuum value.
    expect(t).toBeGreaterThan(Math.sqrt(2 / GRAVITY) - 0.01);
    expect(t).toBeLessThan(Math.sqrt(2 / GRAVITY) + 0.03);
  });

  it("bounces on the table with the restitution squared in height, and reports the side", () => {
    const s = rally();
    s.ball.pos = [-0.8, 0.5, 0];
    s.ball.vel = [0, 0, 0];
    const bounces: Side[] = [];
    let peak = 0;
    let bounced = false;
    run(
      s,
      1.5,
      { onBounce: (side) => (bounced = (bounces.push(side), true)) },
      () => bounced && s.ball.vel[1] <= 0,
    );
    // Track the apex after the first bounce.
    s.phase = "point"; // no more events
    run(s, 0.6, {}, () => false);
    expect(bounces).toEqual([0]);
    const s2 = rally();
    s2.ball.pos = [-0.8, 0.5, 0];
    s2.ball.vel = [0, 0, 0];
    let after = false;
    run(s2, 1.5, { onBounce: () => (after = true) }, () => {
      if (after) peak = Math.max(peak, s2.ball.pos[1]);
      return after && s2.ball.vel[1] < 0;
    });
    const dropped = 0.5 - BALL_RADIUS;
    const rebound = peak - BALL_RADIUS;
    expect(rebound / dropped).toBeGreaterThan(TABLE_RESTITUTION ** 2 - 0.05);
    expect(rebound / dropped).toBeLessThan(TABLE_RESTITUTION ** 2 + 0.03);
  });

  it("does not bounce outside the table", () => {
    const s = rally();
    s.ball.pos = [TABLE_LENGTH / 2 + 0.3, 0.3, 0];
    s.ball.vel = [0, 0, 0];
    let bounces = 0;
    run(s, 0.6, { onBounce: () => bounces++ });
    expect(bounces).toBe(0);
    expect(s.ball.pos[1]).toBeLessThan(0);
  });

  it("the net stops a low ball and lets a high one pass", () => {
    const low = rally();
    low.ball.pos = [-0.3, 0.1, 0];
    low.ball.vel = [6, 0.5, 0];
    let nets = 0;
    run(low, 0.5, { onNet: () => nets++ });
    expect(nets).toBe(1);
    expect(low.ball.pos[0]).toBeLessThan(0.01);
    expect(low.ball.vel[0]).toBeLessThan(0);

    const high = rally();
    high.ball.pos = [-0.3, NET_HEIGHT + 0.15, 0];
    high.ball.vel = [6, 0, 0];
    nets = 0;
    run(high, 0.2, { onNet: () => nets++ });
    expect(nets).toBe(0);
    expect(high.ball.pos[0]).toBeGreaterThan(0.3);
  });

  it("a 14 m/s ball does not tunnel through a paddle (continuous detection)", () => {
    const s = rally();
    s.ball.lastHitBy = 1;
    // Paddle of side 0 at its home pose, facing +X; ball flying at it at max speed.
    const p = s.paddles[0].pose.pos;
    s.ball.pos = [p[0] + 0.3, p[1], p[2] + 0.02];
    s.ball.vel = [-MAX_HIT_SPEED, 0.5, 0];
    const hits: Side[] = [];
    run(s, 0.1, { onHit: (side) => hits.push(side) });
    expect(hits).toEqual([0]);
    expect(s.ball.vel[0]).toBeGreaterThan(0);
  });

  it("misses a ball that passes outside the blade", () => {
    const s = rally();
    s.ball.lastHitBy = 1;
    const p = s.paddles[0].pose.pos;
    s.ball.pos = [p[0] + 0.3, p[1], p[2] + 0.4];
    s.ball.vel = [-8, 0, 0];
    const hits: Side[] = [];
    run(s, 0.1, { onHit: (side) => hits.push(side) });
    expect(hits).toEqual([]);
    expect(s.ball.vel[0]).toBeLessThan(0);
  });

  it("respects canHit and the hit cooldown", () => {
    const s = rally();
    s.ball.lastHitBy = 1;
    const p = s.paddles[0].pose.pos;
    s.ball.pos = [p[0] + 0.2, p[1], p[2]];
    s.ball.vel = [-6, 0, 0];
    const hits: Side[] = [];
    run(s, 0.1, { canHit: () => false, onHit: (side) => hits.push(side) });
    expect(hits).toEqual([]);
    s.ball.pos = [p[0] + 0.2, p[1], p[2]];
    s.ball.vel = [-6, 0, 0];
    s.paddles[0].lastHitAt = s.simTime * 1000;
    run(s, 0.05, { onHit: (side) => hits.push(side) });
    expect(hits).toEqual([]);
  });

  it("a straight hit with a moving paddle sends the ball over the net to the other half", () => {
    for (const side of [0, 1] as const) {
      const s = rally();
      const dir = side === 0 ? 1 : -1;
      s.ball.lastHitBy = side === 0 ? 1 : 0;
      s.ball.bounces = [1, 1];
      const p = s.paddles[side].pose.pos;
      s.ball.pos = [p[0] + dir * 0.25, p[1], p[2]];
      s.ball.vel = [-dir * 4, -0.5, 0];
      s.paddles[side].vel = [dir * 4, 0, 0];
      const events: string[] = [];
      let crossed = false;
      let landed: number | null = null;
      s.paddles[side].prevPose = { pos: [...p], quat: [...s.paddles[side].pose.quat] };
      run(
        s,
        1.2,
        {
          onHit: (hitSide, speed) => {
            events.push(`hit${hitSide}`);
            expect(speed).toBeGreaterThanOrEqual(MIN_HIT_SPEED - 1e-9);
            expect(speed).toBeLessThanOrEqual(MAX_HIT_SPEED + 1e-9);
          },
          onNet: () => events.push("net"),
          onBounce: (b) => {
            events.push(`bounce${b}`);
            if (landed === null) landed = s.ball.pos[0];
          },
        },
        () => {
          crossed ||= s.ball.pos[0] * dir > 0;
          return landed !== null;
        },
      );
      expect(events[0]).toBe(`hit${side}`);
      expect(events).not.toContain("net");
      expect(crossed).toBe(true);
      expect(landed).not.toBeNull();
      expect((landed ?? 0) * dir).toBeGreaterThan(0.3);
    }
  });
});

describe("predictFlight", () => {
  it("predicts bounces on both halves and the net height", () => {
    const flight = predictFlight([-1.3, 0.3, 0] as Vec3, [4, 3, 0] as Vec3, { maxBounces: 2 });
    expect(flight.netHit).toBe(false);
    expect(flight.netY).not.toBeNull();
    expect(flight.bounces.length).toBeGreaterThan(0);
  });
});
