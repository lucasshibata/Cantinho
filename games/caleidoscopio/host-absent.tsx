"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useState } from "react";
import type { HostView } from "./types";

/** Seconds left, counting down locally from the duration the server sent. */
function useSecondsLeft(ms: number): number {
  const [now, setNow] = useState(() => performance.now());
  const [start, setStart] = useState(() => performance.now());
  useEffect(() => {
    setStart(performance.now());
    setNow(performance.now());
    const id = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(id);
  }, [ms]);
  return Math.max(0, Math.ceil((ms - (now - start)) / 1000));
}

/** "Waiting for X to come back..." during the grace, then "Autopilot playing for X". */
export function AbsentBanner({ absent }: { absent: NonNullable<HostView["absent"]> }) {
  const secs = useSecondsLeft(absent.inMs);
  const waiting = absent.inMs > 0 && secs > 0;
  return (
    <div
      className="inline-flex items-center gap-3 rounded-full bg-amber-300 px-6 py-1 text-ink"
      style={{ fontSize: "calc(var(--stone) * 0.7)" }}
      role="status"
    >
      {waiting ? (
        <>
          <Icon name="hourglass" /> Esperando {absent.name} voltar…
          <span className="tabular-nums">{secs}</span>
        </>
      ) : (
        <>
          <Icon name="robot" /> Piloto automático jogando por {absent.name}
        </>
      )}
    </div>
  );
}
