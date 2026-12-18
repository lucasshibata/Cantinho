"use client";

import { Icon } from "@party-games/ui";
import { useCountdown } from "./host-yield";
import type { HostView } from "./types";

/** "Waiting for X to come back..." while the grace runs, then "Autopilot playing for X". */
export function AbsentBanner({ absent }: { absent: NonNullable<HostView["absent"]> }) {
  const left = useCountdown(absent.inMs);
  const waiting = absent.inMs > 0 && (left ?? 0) > 0;
  return (
    <div
      className="flex items-center gap-3 rounded-3xl bg-amber-300 px-8 py-3 text-center text-3xl font-black text-amber-950"
      role="status"
    >
      {waiting ? (
        <>
          <Icon name="hourglass" /> Esperando {absent.name} voltar…
          <span className="tabular-nums">{Math.ceil((left ?? 0) / 1000)}</span>
        </>
      ) : (
        <>
          <Icon name="robot" /> Piloto automático jogando por {absent.name}
        </>
      )}
    </div>
  );
}
