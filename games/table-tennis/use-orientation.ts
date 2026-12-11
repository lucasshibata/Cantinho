"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { POSE_SEND_HZ } from "./config";
import {
  IDENTITY,
  fromDeviceOrientation,
  fromTip,
  relativeTo,
  round4,
  toTilt,
} from "./orientation-math";
import type { Tilt } from "./orientation-math";
import type { Input, Quat, Vec3 } from "./types";

/**
 * - idle: not started yet (waiting for the "Começar" tap)
 * - active: sensors are sending
 * - pad: no usable sensor (PC, no HTTPS, denied): a touch/mouse pad replaces it
 */
export type OrientationStatus = "idle" | "active" | "pad";

/** Why the pad fallback is used instead of the sensors. */
export type PadReason = "insecure" | "unsupported" | "denied";

const SENSOR_TIMEOUT_MS = 1_500;
const TILT_UI_HZ = 15;
/** Pad: radians of lean per pixel dragged sideways, and of forward swing per pixel dragged up. */
const PAD_LEAN_PER_PX = 0.005;
const PAD_FORWARD_PER_PX = 0.012;
const PAD_MAX_LEAN = 0.8;
const PAD_MAX_FORWARD = Math.PI / 2;

type PermissionFn = () => Promise<"granted" | "denied">;

function iosPermission(target: unknown): PermissionFn | null {
  const fn = (target as { requestPermission?: PermissionFn } | undefined)?.requestPermission;
  return typeof fn === "function" ? fn.bind(target) : null;
}

export interface Orientation {
  status: OrientationStatus;
  padReason: PadReason | null;
  /** True once the player tapped "Começar" (sensor or pad). */
  started: boolean;
  /** Must run inside a tap handler (iOS permission). Also calibrates. */
  start(): Promise<void>;
  /** Stores the current pose as the new neutral pose and tells the server. */
  recalibrate(): void;
  /** Current tilt relative to neutral, refreshed ~15 Hz (for the indicator). */
  tilt: Tilt;
  /** Pointer handlers for the pad fallback (spread on the touch area). */
  padHandlers: {
    onPointerDown(event: React.PointerEvent): void;
    onPointerMove(event: React.PointerEvent): void;
    onPointerUp(event: React.PointerEvent): void;
    onPointerCancel(event: React.PointerEvent): void;
  };
}

const ZERO_TILT: Tilt = { lateral: 0, forward: 0 };

/**
 * Phone orientation as a quaternion relative to a calibrated neutral pose, sent as `pose`
 * inputs at most POSE_SEND_HZ times per second while `live`.
 *
 * Convention: q = Rz(alpha) * Rx(beta) * Ry(gamma) (W3C device frame, see orientation-math.ts),
 * q_rel = conjugate(q0) * q, with q0 captured on start / recalibrate.
 */
export function useOrientation(live: boolean, sendInput: (input: Input) => void): Orientation {
  const [status, setStatus] = useState<OrientationStatus>("idle");
  const [padReason, setPadReason] = useState<PadReason | null>(null);
  const [tilt, setTilt] = useState<Tilt>(ZERO_TILT);

  const liveRef = useRef(live);
  const sendRef = useRef(sendInput);
  const statusRef = useRef<OrientationStatus>("idle");
  const rawRef = useRef<Quat | null>(null);
  const neutralRef = useRef<Quat | null>(null);
  const relRef = useRef<Quat>(IDENTITY);
  const accelRef = useRef<Vec3 | null>(null);
  const lastSentRef = useRef(0);
  const padRef = useRef({ lean: 0, forward: 0, x: 0, y: 0, down: false });
  const gotSampleRef = useRef(false);

  useEffect(() => {
    liveRef.current = live;
    sendRef.current = sendInput;
  });

  const setBoth = useCallback((next: OrientationStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const fallToPad = useCallback(
    (reason: PadReason) => {
      setPadReason(reason);
      setBoth("pad");
    },
    [setBoth],
  );

  const sendPose = useCallback((q: Quat, a: Vec3 | null) => {
    sendRef.current({
      type: "pose",
      q: [round4(q[0]), round4(q[1]), round4(q[2]), round4(q[3])],
      a: a ? [round4(a[0]), round4(a[1]), round4(a[2])] : null,
      t: Math.round(performance.now() * 10) / 10,
    });
  }, []);

  const sensing = status === "active" || status === "pad";

  // Sensor mode: deviceorientation / devicemotion listeners.
  useEffect(() => {
    if (status !== "active") return;
    gotSampleRef.current = false;
    const timeout = setTimeout(() => {
      if (!gotSampleRef.current) fallToPad("unsupported");
    }, SENSOR_TIMEOUT_MS);

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.alpha === null || event.beta === null || event.gamma === null) return;
      gotSampleRef.current = true;
      const raw = fromDeviceOrientation(event.alpha, event.beta, event.gamma);
      rawRef.current = raw;
      neutralRef.current ??= raw;
      const rel = relativeTo(neutralRef.current, raw);
      relRef.current = rel;
      if (!liveRef.current) return;
      const now = performance.now();
      if (now - lastSentRef.current < 1000 / POSE_SEND_HZ - 2) return;
      lastSentRef.current = now;
      sendPose(rel, accelRef.current);
    };
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.acceleration;
      accelRef.current = a && a.x !== null && a.y !== null && a.z !== null ? [a.x, a.y, a.z] : null;
    };
    window.addEventListener("deviceorientation", onOrientation);
    window.addEventListener("devicemotion", onMotion);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("deviceorientation", onOrientation);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, [status, sendPose, fallToPad]);

  // Pad mode: send on a timer.
  useEffect(() => {
    if (status !== "pad") return;
    const id = setInterval(() => {
      const pad = padRef.current;
      // The swing comes from the top going forward fast (the server measures it), no fake accel.
      const q = fromTip(pad.lean, pad.forward);
      relRef.current = q;
      if (!liveRef.current) return;
      sendPose(q, null);
    }, 1000 / POSE_SEND_HZ);
    return () => clearInterval(id);
  }, [status, sendPose]);

  // Tilt indicator, throttled.
  useEffect(() => {
    if (!sensing) return;
    const id = setInterval(() => setTilt(toTilt(relRef.current)), 1000 / TILT_UI_HZ);
    return () => clearInterval(id);
  }, [sensing]);

  const start = useCallback(async () => {
    if (typeof window === "undefined") return;
    padRef.current = { lean: 0, forward: 0, x: 0, y: 0, down: false };
    neutralRef.current = null;
    if (!window.isSecureContext) return fallToPad("insecure");
    if (typeof DeviceOrientationEvent === "undefined") return fallToPad("unsupported");
    const askOrientation = iosPermission(DeviceOrientationEvent);
    const askMotion =
      typeof DeviceMotionEvent === "undefined" ? null : iosPermission(DeviceMotionEvent);
    try {
      if (askOrientation) {
        if ((await askOrientation()) !== "granted") return fallToPad("denied");
      }
      if (askMotion) {
        // Without motion we still have orientation; only the swing boost is lost.
        await askMotion().catch(() => "denied");
      }
    } catch {
      return fallToPad("denied");
    }
    setBoth("active");
  }, [setBoth, fallToPad]);

  const recalibrate = useCallback(() => {
    if (statusRef.current === "active") {
      neutralRef.current = rawRef.current;
      relRef.current = IDENTITY;
    } else {
      padRef.current.lean = 0;
      padRef.current.forward = 0;
      relRef.current = IDENTITY;
    }
    sendRef.current({ type: "recalibrate" });
  }, []);

  const padHandlers: Orientation["padHandlers"] = {
    onPointerDown(event) {
      if (statusRef.current !== "pad") return;
      const pad = padRef.current;
      pad.down = true;
      pad.x = event.clientX;
      pad.y = event.clientY;
    },
    onPointerMove(event) {
      const pad = padRef.current;
      if (statusRef.current !== "pad" || !pad.down) return;
      const dx = event.clientX - pad.x;
      const dy = event.clientY - pad.y;
      pad.x = event.clientX;
      pad.y = event.clientY;
      // Sideways drag = top of the phone leaning that way (paddle follows). Dragging up = the
      // top pointing forward: a quick flick up is a swing. Releasing brings it back upright.
      pad.lean = Math.max(-PAD_MAX_LEAN, Math.min(PAD_MAX_LEAN, pad.lean + dx * PAD_LEAN_PER_PX));
      pad.forward = Math.max(0, Math.min(PAD_MAX_FORWARD, pad.forward - dy * PAD_FORWARD_PER_PX));
    },
    onPointerUp() {
      padRef.current.down = false;
      padRef.current.forward = 0;
    },
    onPointerCancel() {
      padRef.current.down = false;
      padRef.current.forward = 0;
    },
  };

  return { status, padReason, started: status !== "idle", start, recalibrate, tilt, padHandlers };
}
