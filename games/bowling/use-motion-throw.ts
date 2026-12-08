"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createThrowDetector } from "./throw-detector";
import type { ThrowReading } from "./throw-detector";

/**
 * - checking: listening, waiting for the first sensor reading
 * - needs-permission: iOS; a tap must call `requestPermission()`
 * - active: the swing is being measured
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

export interface MotionThrow {
  status: MotionStatus;
  /** Must run inside a tap handler (iOS). */
  requestPermission(): Promise<void>;
  /** Call when the button goes down: forgets earlier motion. */
  begin(): void;
  /** Call when the button is released: measures the swing. */
  end(): ThrowReading | null;
  /** Latest smoothed force, for a meter (read in rAF, not in render). */
  readonly levelRef: { readonly current: number };
}

/** Listens to the motion sensors while `enabled` and measures throws on demand. */
export function useMotionThrow(enabled: boolean): MotionThrow {
  const [status, setStatus] = useState<MotionStatus>(initialStatus);
  const detector = useRef(createThrowDetector());
  const levelRef = useRef(0);

  const listening = enabled && (status === "checking" || status === "active");

  useEffect(() => {
    if (!listening) return;
    const current = detector.current;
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
      current.push({
        x: a.x,
        y: a.y,
        z: a.z,
        twist: event.rotationRate?.gamma ?? 0,
        t: event.timeStamp,
      });
      levelRef.current = current.level;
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

  const begin = useCallback(() => detector.current.mark(), []);
  const end = useCallback(
    (): ThrowReading | null => (status === "active" ? detector.current.release() : null),
    [status],
  );

  return { status, requestPermission, begin, end, levelRef };
}
