"use client";

import { Icon } from "@party-games/ui";
import { Hourglass } from "./host-effects";
import { useCountdown } from "./host-yield";
import type { HostView } from "./types";

/** "Waiting for X to come back..." while the grace runs, then "Autopilot playing for X". */
export function AbsentBanner({ absent }: { absent: NonNullable<HostView["absent"]> }) {
  const left = useCountdown(absent.inMs);
  const waiting = absent.inMs > 0 && (left ?? 0) > 0;
  return (
    <div
      className="flex items-center gap-[1cqw] rdl-sign relative px-[2.4cqw] py-[1cqw] text-center text-[1.9cqw] font-black text-[#3a2412] [--frame:1.4cqw]"
      role="status"
    >
      {waiting ? (
        <>
          <Hourglass className="h-[2em]" /> Esperando {absent.name} voltar…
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
