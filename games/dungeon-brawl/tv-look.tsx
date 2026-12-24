"use client";

import { cn } from "@party-games/ui";
import { useEffect, type ReactNode } from "react";
import { GOBLIN, TV_ART, TV_ART_URLS, parchmentStyle, type GoblinPose } from "./tv-art";

/** Loads the TV art when the game opens, so nothing pops in the middle of a scene. */
export function usePreloadTvArt(): void {
  useEffect(() => {
    for (const src of TV_ART_URLS) new Image().src = src;
  }, []);
}

/** A decorative picture (the text next to it says what it means). */
export function Art({ src, className }: { src: string; className?: string }) {
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("select-none object-contain", className)} />;
}

/** The tavern table behind everything; covers the forest of the site while this game is open. */
export function TableBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1]">
      <img src={TV_ART.table} alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-[#1c0f06]/35" />
    </div>
  );
}

export function Goblin({ pose, className }: { pose: GoblinPose; className?: string }) {
  return <Art key={pose} src={GOBLIN[pose]} className={cn("db-pop", className)} />;
}

/** Message on a nailed parchment. */
export function Parchment({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn("w-full px-[1.6rem] pb-[0.9rem] pt-[1.1rem] text-center font-black leading-tight text-[#3b2410]", className)}
      style={parchmentStyle}
    >
      {children}
    </div>
  );
}
