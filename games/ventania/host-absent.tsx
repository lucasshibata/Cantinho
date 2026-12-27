"use client";

import { Icon } from "@party-games/ui";
import { HOST } from "./host-texts";
import { SKY } from "./look";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

/** "Waiting for X to come back..." during the grace, then "going on without X". */
export function AbsentBanner({ absent }: { absent: NonNullable<HostView["absent"]> }) {
  const left = useCountdown(absent.inMs, null) ?? 0;
  const secs = Math.ceil(left / 1000);
  const waiting = secs > 0;
  return (
    <p
      className="flex max-w-full items-center gap-[0.5em] rounded-full px-[1em] py-[0.2em] text-[1.4em] font-black"
      style={{ background: "#ffc93c", color: SKY.ink }}
      role="status"
    >
      <Icon name={waiting ? "hourglass" : "robot"} />
      <span className="min-w-0 truncate">
        {waiting ? HOST.waitingAbsent(absent.name) : HOST.goingWithout(absent.name)}
      </span>
      {waiting && <span className="tabular-nums">{secs}</span>}
    </p>
  );
}
