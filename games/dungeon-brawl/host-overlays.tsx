"use client";

import { useEffect, useState } from "react";
import { cn } from "@party-games/ui";
import { DIE_ROLL_MS, RollingDie, type KeyedEvent } from "./anim";
import { TV_ART } from "./tv-art";
import { Art, Goblin } from "./tv-look";
import type { GameEvent, PublicPlayerInfo } from "./types";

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
      className="db-fade-out pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-[1rem] overflow-hidden"
      // The same panel again: covers what is behind and keeps the frame in place.
      style={{ background: `url(${TV_ART.panel}) center / 100% 100% no-repeat`, ["--db-fade-ms" as string]: `${ms}ms` }}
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
      <div className="relative w-[17rem]">
        <Art src={TV_ART.arch} className="w-full" />
        <Art src={TV_ART.door} className="db-door-shut absolute inset-0 h-full w-full" />
        <Art src={TV_ART.dust} className="db-dust absolute inset-x-0 bottom-0 w-full" />
        <Art src={TV_ART.flyingDoor} className="db-door absolute inset-0 h-full w-full" />
        <Art src={TV_ART.boot} className="db-boot absolute bottom-0 left-[-2rem] w-[11rem]" />
        <span className="db-burst absolute inset-0 flex items-center justify-center">
          <Art src={TV_ART.burst} className="absolute w-[12rem]" />
          <span className="relative text-[3rem] font-black italic text-[#7c2d12]">PÁ!</span>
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
      <Goblin pose="running" className="h-[12rem]" />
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

const hasOverlay = (e: GameEvent): boolean =>
  e.type === "flee_roll" || (e.type === "door_opened" && e.faceUp);

/**
 * Event animations over the left column of the TV (the parent must be `relative`). Keeps the last
 * kick or flee roll: its consequences (level lost, death) arrive in the same burst and must not cut it.
 */
export function HostOverlays({ event, players }: { event: KeyedEvent | null; players: PublicPlayerInfo[] }) {
  const [shown, setShown] = useState<KeyedEvent | null>(null);
  if (event && event.key !== shown?.key && hasOverlay(event.event)) setShown(event);
  if (!shown) return null;
  const e = shown.event;
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? "?";
  if (e.type === "door_opened") return <KickOverlay key={shown.key} name={name(e.playerId)} />;
  if (e.type === "flee_roll") return <FleeOverlay key={shown.key} name={name(e.playerId)} die={e.die} success={e.success} />;
  return null;
}
