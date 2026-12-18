import { describe, expect, it } from "vitest";
import { evaluateLiveness, isPingDue, shouldProbeAfterSend, wasThrottled } from "./heartbeat";

const limits = { heartbeatTimeoutMs: 9000, probeTimeoutMs: 2500 };

describe("evaluateLiveness", () => {
  it("is alive with recent messages", () => {
    expect(evaluateLiveness({ now: 5000, lastMessageAt: 1000, probeSentAt: null }, limits)).toBe(
      "alive",
    );
  });
  it("is dead after the heartbeat timeout", () => {
    expect(evaluateLiveness({ now: 10000, lastMessageAt: 1000, probeSentAt: null }, limits)).toBe(
      "dead",
    );
  });
  it("is dead when a probe goes unanswered", () => {
    expect(evaluateLiveness({ now: 4600, lastMessageAt: 1000, probeSentAt: 2000 }, limits)).toBe(
      "dead",
    );
  });
  it("waits for the probe timeout", () => {
    expect(evaluateLiveness({ now: 4000, lastMessageAt: 1000, probeSentAt: 2000 }, limits)).toBe(
      "alive",
    );
  });
  it("is alive when a message arrived after the probe", () => {
    expect(evaluateLiveness({ now: 6000, lastMessageAt: 3000, probeSentAt: 2000 }, limits)).toBe(
      "alive",
    );
  });
});

describe("isPingDue / shouldProbeAfterSend / wasThrottled", () => {
  it("pings on the interval", () => {
    expect(isPingDue(4000, 0, 4000)).toBe(true);
    expect(isPingDue(3999, 0, 4000)).toBe(false);
  });
  it("probes after send only when quiet", () => {
    expect(shouldProbeAfterSend(5000, 1000, 3000)).toBe(true);
    expect(shouldProbeAfterSend(2000, 1000, 3000)).toBe(false);
  });
  it("detects throttled timers", () => {
    expect(wasThrottled(10000, 0, 500)).toBe(true);
    expect(wasThrottled(600, 0, 500)).toBe(false);
  });
});
