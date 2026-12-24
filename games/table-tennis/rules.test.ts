import { makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import {
  FINAL_MS,
  POINTS_TO_WIN,
  POINT_PAUSE_MS,
  POINT_SCORE,
  READY_MS,
  RESUME_MS,
  SERVE_TIMEOUT_MS,
  WIN_BONUS,
  advancePhase,
  beginReady,
  beginResume,
  beginServe,
  canHit,
  createInitialState,
  finalScores,
  isBallVisible,
  judgeFallenBall,
  parseInput,
  pauseMatch,
  registerBounce,
  registerHit,
  registerNet,
  scorePoint,
  serverFor,
  startToss,
  walkover,
} from "./rules";
import { TOSS_MISS_HEIGHT, TOSS_SPEED } from "./config";
import type { State } from "./types";

const fresh = (): State => createInitialState([makePlayer("a"), makePlayer("b")]);

/** A state in a rally where `hitter` just hit the ball. */
function rallyFrom(hitter: 0 | 1, isServe = false): State {
  const s = fresh();
  s.phase = "rally";
  s.ball.lastHitBy = hitter;
  s.ball.isServe = isServe;
  return s;
}

describe("parseInput", () => {
  it("accepts a valid pose and normalizes the quaternion", () => {
    const parsed = parseInput({ type: "pose", q: [0, 0, 0, 1.05], a: [1, 2, 3], t: 10 });
    expect(parsed).toEqual({ type: "pose", q: [0, 0, 0, 1], a: [1, 2, 3], t: 10 });
    expect(parseInput({ type: "pose", q: [0, 0, 0, 1], t: 0 })).toEqual({
      type: "pose",
      q: [0, 0, 0, 1],
      a: null,
      t: 0,
    });
  });

  it("clamps the acceleration", () => {
    const parsed = parseInput({ type: "pose", q: [0, 0, 0, 1], a: [1e6, -1e6, 0], t: 1 });
    expect(parsed).toMatchObject({ a: [200, -200, 0] });
  });

  it("rejects bad poses", () => {
    expect(parseInput({ type: "pose", q: [0, 0, 0], t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 0], t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 5], t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, Number.NaN], t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 1], t: Number.POSITIVE_INFINITY })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 1] })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 1], a: [1, 2], t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: [0, 0, 0, 1], a: "x", t: 1 })).toBeNull();
    expect(parseInput({ type: "pose", q: ["0", 0, 0, 1], t: 1 })).toBeNull();
  });

  it("accepts serve and recalibrate, rejects everything else", () => {
    expect(parseInput({ type: "serve" })).toEqual({ type: "serve" });
    expect(parseInput({ type: "recalibrate" })).toEqual({ type: "recalibrate" });
    expect(parseInput({ type: "swing", power: 1 })).toBeNull();
    expect(parseInput(null)).toBeNull();
    expect(parseInput("serve")).toBeNull();
  });
});

describe("serve flow", () => {
  it("alternates the server every two points", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => serverFor([n, 0]))).toEqual([0, 0, 1, 1, 0, 0, 1]);
  });

  it("starts ready, then serving, then tosses in front of the server paddle", () => {
    const s = fresh();
    beginReady(s, 1000);
    expect(s.phase).toBe("ready");
    expect(s.phaseEndsAt).toBe(1000 + READY_MS);
    expect(advancePhase(s, 4000)).toBe("serving");
    expect(s.phase).toBe("serving");
    expect(s.phaseEndsAt).toBe(4000 + SERVE_TIMEOUT_MS);
    expect(isBallVisible(s)).toBe(false);
    expect(startToss(s)).toBe(true);
    expect(s.phase).toBe("toss");
    expect(s.ball.vel[1]).toBe(TOSS_SPEED);
    // Side 0 serves from x < 0, the ball is a bit in front (towards the net).
    expect(s.ball.pos[0]).toBeGreaterThan(s.paddles[0].pose.pos[0]);
    expect(isBallVisible(s)).toBe(true);
    expect(startToss(s)).toBe(false);
  });

  it("an unserved ball is tossed automatically when the time runs out", () => {
    const s = fresh();
    beginServe(s, 0);
    expect(advancePhase(s, SERVE_TIMEOUT_MS)).toBe("toss");
    expect(s.phase).toBe("toss");
  });

  it("only the server can hit the toss, and it starts the rally as a serve", () => {
    const s = fresh();
    beginServe(s, 0);
    startToss(s);
    expect(canHit(s, 1)).toBe(false);
    expect(canHit(s, 0)).toBe(true);
    expect(registerHit(s, 0)).toBeNull();
    expect(s.phase).toBe("rally");
    expect(s.ball.isServe).toBe(true);
    expect(s.ball.lastHitBy).toBe(0);
    expect(s.hits).toBe(1);
  });

  it("a missed toss gives the point to the receiver (fell, or bounced)", () => {
    const s = fresh();
    beginServe(s, 0);
    startToss(s);
    s.ball.pos = [-1.5, TOSS_MISS_HEIGHT - 0.01, 0];
    expect(judgeFallenBall(s)).toEqual({ scorer: 1, reason: "toss_missed" });
    expect(registerBounce(s, 0)).toEqual({ scorer: 1, reason: "toss_missed" });
  });

  it("a legal serve bounces on the own side, then on the opponent's", () => {
    const s = rallyFrom(0, true);
    expect(registerBounce(s, 0)).toBeNull();
    expect(registerBounce(s, 1)).toBeNull();
  });

  it("a serve that skips the own side is a bad serve", () => {
    const s = rallyFrom(0, true);
    expect(registerBounce(s, 1)).toEqual({ scorer: 1, reason: "bad_serve" });
  });

  it("a serve that bounces twice on the own side is a bad serve", () => {
    const s = rallyFrom(0, true);
    registerBounce(s, 0);
    expect(registerBounce(s, 0)).toEqual({ scorer: 1, reason: "bad_serve" });
  });

  it("a serve that falls without reaching the other half is a bad serve", () => {
    const s = rallyFrom(0, true);
    registerBounce(s, 0);
    s.ball.pos = [0.5, TOSS_MISS_HEIGHT - 0.1, 3];
    expect(judgeFallenBall(s)).toEqual({ scorer: 1, reason: "bad_serve" });
  });
});

describe("rally rules", () => {
  it("one bounce on the receiver's side, then the receiver returns it", () => {
    const s = rallyFrom(0);
    expect(registerBounce(s, 1)).toBeNull();
    expect(canHit(s, 1)).toBe(true);
    expect(canHit(s, 0)).toBe(false); // nobody hits twice in a row
    expect(registerHit(s, 1)).toBeNull();
    expect(s.ball.lastHitBy).toBe(1);
    expect(s.ball.bounces).toEqual([0, 0]);
    expect(s.hits).toBe(1);
    expect(s.ball.isServe).toBe(false);
  });

  it("a second bounce on the receiver's side is a double bounce", () => {
    const s = rallyFrom(0);
    registerBounce(s, 1);
    expect(registerBounce(s, 1)).toEqual({ scorer: 0, reason: "double_bounce" });
  });

  it("hitting before the ball bounced on the own side is a volley (no_bounce)", () => {
    const s = rallyFrom(0);
    expect(registerHit(s, 1)).toEqual({ scorer: 0, reason: "no_bounce" });
  });

  it("a ball that bounces on the hitter's own side is out (not a serve)", () => {
    const s = rallyFrom(0);
    expect(registerBounce(s, 0)).toEqual({ scorer: 1, reason: "out" });
  });

  it("the net gives the point to the other side", () => {
    expect(registerNet(rallyFrom(0))).toEqual({ scorer: 1, reason: "net" });
    expect(registerNet(rallyFrom(1))).toEqual({ scorer: 0, reason: "net" });
  });

  it("a ball that never touched the other half is out; one nobody returned is missed", () => {
    const out = rallyFrom(0);
    out.ball.pos = [2, TOSS_MISS_HEIGHT - 0.1, 0];
    expect(judgeFallenBall(out)).toEqual({ scorer: 1, reason: "out" });

    const missed = rallyFrom(0);
    registerBounce(missed, 1);
    missed.ball.pos = [2, TOSS_MISS_HEIGHT - 0.1, 0];
    expect(judgeFallenBall(missed)).toEqual({ scorer: 0, reason: "missed" });
  });

  it("does not judge a ball that is still above table level", () => {
    const s = rallyFrom(0);
    s.ball.pos = [0, 0.3, 0];
    expect(judgeFallenBall(s)).toBeNull();
  });
});

describe("scoring", () => {
  it("a point pauses before the next serve, which comes after the pause", () => {
    const s = rallyFrom(0);
    scorePoint(s, 0, "missed", 500);
    expect(s.scores).toEqual([1, 0]);
    expect(s.phase).toBe("point");
    expect(s.phaseEndsAt).toBe(500 + POINT_PAUSE_MS);
    expect(s.lastPointBy).toBe(0);
    expect(s.lastPointReason).toBe("missed");
    expect(advancePhase(s, 2000)).toBe("serving");
    expect(s.rallyId).toBe(1);
  });

  it("wins at 11 with a lead of two, not before", () => {
    const s = fresh();
    s.scores = [9, 10];
    scorePoint(s, 0, "missed", 0);
    expect(s.phase).toBe("point");
    s.scores = [10, 10];
    scorePoint(s, 0, "missed", 0);
    expect(s.phase).toBe("point");
    scorePoint(s, 0, "missed", 0);
    expect(s.phase).toBe("final");
    expect(s.winnerSide).toBe(0);
    expect(s.scores).toEqual([12, 10]);
    const t = fresh();
    t.scores = [0, POINTS_TO_WIN - 1];
    scorePoint(t, 1, "net", 100);
    expect(t.phase).toBe("final");
    expect(t.winnerSide).toBe(1);
    expect(t.phaseEndsAt).toBe(100 + FINAL_MS);
  });

  it("final scores give points plus a winner bonus", () => {
    const s = fresh();
    s.scores = [11, 7];
    s.winnerSide = 0;
    expect(finalScores(s, ["a", "b", "x"])).toEqual({
      a: 1 + 11 * POINT_SCORE + WIN_BONUS,
      b: 1 + 7 * POINT_SCORE,
      x: 0,
    });
  });

  it("a walkover goes to the opponent of whoever left", () => {
    const s = rallyFrom(0);
    walkover(s, 0, 10);
    expect(s.phase).toBe("final");
    expect(s.winnerSide).toBe(1);
    expect(s.lastPointReason).toBe("walkover");
    expect(advancePhase(s, 10 + FINAL_MS)).toBe("end");
  });
});

describe("pause and resume", () => {
  it("pauses any playing phase and remembers it", () => {
    const s = rallyFrom(0);
    expect(pauseMatch(s)).toBe(true);
    expect(s.phase).toBe("paused");
    expect(s.resumePhase).toBe("rally");
    expect(s.phaseEndsAt).toBeNull();
    expect(advancePhase(s, 0)).toBeNull();
  });

  it("does not pause a finished match", () => {
    const s = fresh();
    s.phase = "final";
    expect(pauseMatch(s)).toBe(false);
  });

  it("resumes after a countdown, back to the phase it was in", () => {
    const s = rallyFrom(0);
    pauseMatch(s);
    expect(beginResume(s, 1000)).toBe(true);
    expect(s.phase).toBe("paused");
    expect(s.phaseEndsAt).toBe(1000 + RESUME_MS);
    expect(advancePhase(s, 1000 + RESUME_MS)).toBe("resumed");
    expect(s.phase).toBe("rally");
    expect(s.phaseEndsAt).toBeNull();
  });

  it("a timed phase gets a fresh timer after resuming", () => {
    const s = fresh();
    beginServe(s, 0);
    pauseMatch(s);
    beginResume(s, 100);
    advancePhase(s, 100 + RESUME_MS);
    expect(s.phase).toBe("serving");
    expect(s.phaseEndsAt).toBe(100 + RESUME_MS + SERVE_TIMEOUT_MS);
  });

  it("dropping again during the countdown goes back to waiting", () => {
    const s = rallyFrom(0);
    pauseMatch(s);
    beginResume(s, 0);
    pauseMatch(s);
    expect(s.phaseEndsAt).toBeNull();
    expect(s.resumePhase).toBe("rally");
  });

  it("keeps the ball visible while paused in a rally", () => {
    const s = rallyFrom(0);
    pauseMatch(s);
    expect(isBallVisible(s)).toBe(true);
    const t = fresh();
    beginServe(t, 0);
    pauseMatch(t);
    expect(isBallVisible(t)).toBe(false);
  });
});
