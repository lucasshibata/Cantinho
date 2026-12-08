"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSwingDetector } from "./swing-detector";

/**
 * - checking: listening, waiting for the first sensor reading
 * - needs-permission: iOS; a tap must call `requestPermission()`
 * - active: swings are being detected
 * - denied: the user refused the sensors
 * - insecure: page is not HTTPS (browsers hide the sensors)
 * - unsupported: no motion sensor (e.g. a PC)
 */
export type MotionStatus =
  "checking" | "needs-permission" | "active" | "denied" | "insecure" | "unsupported";

/** No reading after this long means the device has no usable sensor. */
const SENSOR_TIMEOUT_MS = 1_500;

type PermissionFn = () => Promise<"granted" | "denied">;

/** `DeviceMotionEvent.requestPermission` exists only on iOS Safari. */
function iosPermission(): PermissionFn | null {
  if (typeof DeviceMotionEvent === "undefined") return null;
  const fn = (DeviceMotionEvent as unknown as { requestPermission?: PermissionFn })
    .requestPermission;
  return typeof fn === "function" ? fn.bind(DeviceMotionEvent) : null;
}

function initialStatus(): MotionStatus {
  if (typeof window === "undefined") return "checking";
  if (!window.isSecureContext) return "insecure";
  if (typeof DeviceMotionEvent === "undefined") return "unsupported";
  return iosPermission() ? "needs-permission" : "checking";
}

export interface MotionSwing {
  status: MotionStatus;
  /** Must run inside a tap handler (iOS). */
  requestPermission(): Promise<void>;
}

/**
 * Listens to the accelerometer while `enabled` and calls `onSwing(power)` for every swing.
 * `onSwing` may change between renders without restarting the sensor.
 */
export function useMotionSwing(enabled: boolean, onSwing: (power: number) => void): MotionSwing {
  const [status, setStatus] = useState<MotionStatus>(initialStatus);
  const onSwingRef = useRef(onSwing);

  useEffect(() => {
    onSwingRef.current = onSwing;
  }, [onSwing]);

  const listening = enabled && (status === "checking" || status === "active");

  useEffect(() => {
    if (!listening) return;
    const detector = createSwingDetector();
    let gotReading = false;
    const timeout = setTimeout(() => {
      if (!gotReading) setStatus("unsupported");
    }, SENSOR_TIMEOUT_MS);

    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      if (!gotReading) {
        gotReading = true;
        setStatus("active");
      }
      const swing = detector.push({ x: a.x, y: a.y, z: a.z, t: event.timeStamp });
      if (swing) onSwingRef.current(swing.power);
    };

    window.addEventListener("devicemotion", onMotion);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, [listening]);

  const requestPermission = useCallback(async () => {
    const ask = iosPermission();
    if (!ask) return;
    try {
      const answer = await ask();
      setStatus(answer === "granted" ? "checking" : "denied");
    } catch {
      setStatus("denied");
    }
  }, []);

  return { status, requestPermission };
}
