import { evaluateLiveness, isPingDue, shouldProbeAfterSend, wasThrottled } from "./heartbeat";

const TICK_MS = 500;

export interface ConnectionMonitorHooks {
  /** Sends a protocol ping on the live room. */
  ping: () => void;
  /** The connection stopped answering. */
  onDead: () => void;
}

/**
 * Watches one live connection (browser only): periodic ping, on-demand probes
 * (tab visible, page restored, back online, input sent) and dead detection.
 * Create one per room; `stop()` removes every timer and listener.
 */
export class ConnectionMonitor {
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastMessageAt = Date.now();
  private lastPingAt = Date.now();
  private lastTickAt = Date.now();
  private probeSentAt: number | null = null;
  private stopped = true;

  constructor(private readonly hooks: ConnectionMonitorHooks) {}

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    const now = Date.now();
    this.lastMessageAt = this.lastPingAt = this.lastTickAt = now;
    this.probeSentAt = null;
    this.timer = setInterval(this.tick, TICK_MS);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pageshow", this.probe);
    window.addEventListener("online", this.probe);
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pageshow", this.probe);
    window.removeEventListener("online", this.probe);
  }

  /** Call on ANY server message. */
  touch(): void {
    this.lastMessageAt = Date.now();
  }

  /** Call after sending an input. */
  afterSend(): void {
    if (shouldProbeAfterSend(Date.now(), this.lastMessageAt)) this.probe();
  }

  private readonly onVisibility = (): void => {
    if (document.visibilityState === "visible") this.probe();
  };

  /** Pings now and expects some reply within PROBE_TIMEOUT_MS. */
  private readonly probe = (): void => {
    if (this.stopped) return;
    const now = Date.now();
    this.probeSentAt ??= now;
    this.lastPingAt = now;
    this.hooks.ping();
  };

  private readonly tick = (): void => {
    if (this.stopped) return;
    const now = Date.now();
    const throttled = wasThrottled(now, this.lastTickAt, TICK_MS);
    this.lastTickAt = now;
    if (throttled) {
      this.probeSentAt = null;
      this.probe();
      return;
    }
    const verdict = evaluateLiveness({
      now,
      lastMessageAt: this.lastMessageAt,
      probeSentAt: this.probeSentAt,
    });
    if (verdict === "dead") {
      this.stop();
      this.hooks.onDead();
      return;
    }
    if (this.probeSentAt !== null && this.lastMessageAt > this.probeSentAt) this.probeSentAt = null;
    if (isPingDue(now, this.lastPingAt)) {
      this.lastPingAt = now;
      this.hooks.ping();
    }
  };
}
