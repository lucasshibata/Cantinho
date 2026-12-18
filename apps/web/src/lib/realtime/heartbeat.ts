import {
  HEARTBEAT_INTERVAL_MS,
  HEARTBEAT_TIMEOUT_MS,
  PROBE_TIMEOUT_MS,
  SEND_PROBE_QUIET_MS,
} from "@party-games/protocol";

export interface LivenessInput {
  now: number;
  /** When the last server message (of any kind) arrived. */
  lastMessageAt: number;
  /** When the pending on-demand probe was sent, or null. */
  probeSentAt: number | null;
}

export interface LivenessLimits {
  heartbeatTimeoutMs: number;
  probeTimeoutMs: number;
}

const DEFAULT_LIMITS: LivenessLimits = {
  heartbeatTimeoutMs: HEARTBEAT_TIMEOUT_MS,
  probeTimeoutMs: PROBE_TIMEOUT_MS,
};

/** Dead when the server was silent too long, or a probe went unanswered. */
export function evaluateLiveness(
  input: LivenessInput,
  limits: LivenessLimits = DEFAULT_LIMITS,
): "alive" | "dead" {
  const { now, lastMessageAt, probeSentAt } = input;
  if (now - lastMessageAt >= limits.heartbeatTimeoutMs) return "dead";
  const probeUnanswered = probeSentAt !== null && lastMessageAt <= probeSentAt;
  if (probeUnanswered && now - probeSentAt >= limits.probeTimeoutMs) return "dead";
  return "alive";
}

/** True when it is time for the periodic ping. */
export function isPingDue(
  now: number,
  lastPingAt: number,
  intervalMs: number = HEARTBEAT_INTERVAL_MS,
): boolean {
  return now - lastPingAt >= intervalMs;
}

/** After sending an input: worth probing only when the server has been quiet for a while. */
export function shouldProbeAfterSend(
  now: number,
  lastMessageAt: number,
  quietMs: number = SEND_PROBE_QUIET_MS,
): boolean {
  return now - lastMessageAt >= quietMs;
}

/**
 * A timer that fires much later than scheduled means the page was frozen or
 * throttled (background tab, locked screen): the silence says nothing about the
 * socket, so probe instead of declaring it dead.
 */
export function wasThrottled(now: number, lastTickAt: number, tickMs: number): boolean {
  return now - lastTickAt > tickMs * 3;
}
