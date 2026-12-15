"use client";

import { useEffect, useState } from "react";
import { Icon, cn } from "@party-games/ui";
import { DIE_ROLL_MS, RollingDie, type KeyedEvent } from "./anim";
import type { PublicPlayerInfo } from "./types";

/** How long each overlay stays (the CSS animations are timed to these). */
export const KICK_MS = 1300;
const FLEE_MS = DIE_ROLL_MS + 1700;

/** Hides itself after `ms`; mount with a new key for every event. */
function useVisibleFor(ms: number): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return visible;
}

function Shade({ ms, children }: { ms: number; children: React.ReactNode }) {
  return (
    <div
      aria-hidden
      className="db-fade-out pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-[1rem] overflow-hidden rounded-[1.5rem] bg-black/80"
      style={{ ["--db-fade-ms" as string]: `${ms}ms` }}
    >
      {children}
    </div>
  );
}

/** A boot kicks the door, the door flies off and the card flips in behind it. */
function KickOverlay({ name }: { name: string }) {
  const visible = useVisibleFor(KICK_MS);
  if (!visible) return null;
  return (
    <Shade ms={KICK_MS}>
      <div className="relative flex items-center justify-center">
        <span className="db-door block rounded-[1.25rem] bg-amber-800 px-[2.5rem] py-[1.5rem] text-[9rem] leading-none text-amber-200 ring-8 ring-amber-950">
          <Icon name="doorGate" />
        </span>
        <span className="db-boot absolute left-0 top-1/2 -translate-y-1/2 text-[5rem] leading-none text-amber-100">
          <Icon name="boots" />
        </span>
        <span className="db-burst absolute text-[3.5rem] font-black italic text-pop-yellow [text-shadow:0_4px_0_#7c2d12]">
          PÁ!
        </span>
      </div>
      <p className="text-[1.75rem] font-black text-white">{name} chutou a porta!</p>
    </Shade>
  );
}

function FleeOverlay({ name, die, success }: { name: string; die: number; success: boolean }) {
  const visible = useVisibleFor(FLEE_MS);
  if (!visible) return null;
  return (
    <Shade ms={FLEE_MS}>
      <p className="text-[1.75rem] font-black text-white">{name} tenta fugir…</p>
      <RollingDie die={die} className="flex flex-col items-center gap-[0.75rem] text-[8rem] leading-none text-white">
        <span
          className={cn(
            "db-pop rounded-full px-[1.25rem] py-[0.25rem] text-[2rem] font-black",
            success ? "bg-emerald-300 text-emerald-950" : "bg-red-300 text-red-950",
          )}
        >
          {die} · {success ? "Escapou!" : "Foi pego!"}
        </span>
      </RollingDie>
    </Shade>
  );
}

/** Event animations over the left column of the TV (the parent must be `relative`). */
export function HostOverlays({ event, players }: { event: KeyedEvent | null; players: PublicPlayerInfo[] }) {
  if (!event) return null;
  const e = event.event;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  if (e.type === "door_opened" && e.faceUp) return <KickOverlay key={event.key} name={name(e.playerId)} />;
  if (e.type === "flee_roll") return <FleeOverlay key={event.key} name={name(e.playerId)} die={e.die} success={e.success} />;
  return null;
}
