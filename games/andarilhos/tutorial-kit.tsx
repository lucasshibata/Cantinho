"use client";

import { Actor, CAST, CastFace, Tag, cn, type CastId } from "@party-games/ui";
import type { ReactNode } from "react";
import type { SpaceKind } from "./config";
import { INK, PAPER, SPACE_COLORS, SpaceIcon, TravelerPiece } from "./look";
import { SPACE_NAMES } from "./text";

/* Shared pieces of the tutorial scenes: paper, stops, travelers and notes. */

export const CARD = "#fffaf0";

export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0" style={{ background: PAPER, color: INK }}>
      {children}
    </div>
  );
}

/** A stop of the road: round seal with its icon and name below. */
export function Stop({
  kind,
  x,
  y,
  size = 11,
  lit = false,
  dim = false,
}: {
  kind: SpaceKind;
  x: number;
  y: number;
  size?: number;
  lit?: boolean;
  dim?: boolean;
}) {
  return (
    <Actor x={x} y={y} opacity={dim ? 0.3 : 1}>
      <div className="relative">
        <div
          className="grid place-items-center rounded-full border-solid transition-shadow duration-300"
          style={{
            width: `${size}cqw`,
            height: `${size}cqw`,
            borderWidth: "0.6cqw",
            borderColor: SPACE_COLORS[kind],
            background: CARD,
            boxShadow: lit ? "0 0 0 0.9cqw #d8a92f" : "0 0 0 0 #d8a92f",
          }}
        >
          <SpaceIcon kind={kind} className={size > 12 ? "text-[10cqw]" : "text-[7cqw]"} />
        </div>
        <p className="absolute left-1/2 top-full mt-[0.6em] -translate-x-1/2 whitespace-nowrap text-[1.5em] leading-none">
          {SPACE_NAMES[kind]}
        </p>
      </div>
    </Actor>
  );
}

/** A traveler on the road: the figure in the player's color, with face and name on top. */
export function Walker({
  who,
  x,
  y,
  active = false,
  ms = 900,
}: {
  who: CastId;
  x: number;
  y: number;
  active?: boolean;
  ms?: number;
}) {
  return (
    <Actor x={x} y={y} ms={ms} z={active ? 20 : 10} scale={active ? 1.12 : 1}>
      <div className="flex flex-col items-center">
        <span className={cn("rounded-full px-[0.5em] text-[1.5em] leading-tight", !active && "opacity-90")} style={{ background: active ? INK : CARD, color: active ? PAPER : INK }}>
          {CAST[who].name}
        </span>
        <CastFace who={who} size={5} />
        <div style={{ width: "6.4cqw", height: "9cqw", marginTop: "-0.6cqw" }}>
          <TravelerPiece color={CAST[who].color} className="size-full" />
        </div>
      </div>
    </Actor>
  );
}

/** A sentence that pops up. */
export function Note({
  x,
  y,
  show,
  tone = "dark",
  delay,
  children,
}: {
  x: number;
  y: number;
  show: boolean;
  tone?: "dark" | "yellow" | "good" | "bad";
  delay?: number;
  children: ReactNode;
}) {
  return (
    <Actor x={x} y={y} show={show} delay={delay} ease="pop" z={30} className="text-[1.8em]">
      <Tag tone={tone}>{children}</Tag>
    </Actor>
  );
}
