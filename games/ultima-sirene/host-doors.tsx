"use client";

import { Icon, cn } from "@party-games/ui";
import { pointStyle } from "./city-art";
import type { Door, Layout, Link } from "./map";

const BAR: Record<Door["state"], string> = {
  closed: "bg-amber-500 border-2 border-ink",
  reinforced: "bg-white border-2 border-ink",
  open: "border-2 border-emerald-300 bg-emerald-500/50",
  destroyed: "border-2 border-dashed border-rose-500",
};

const DOOR_LABEL: Record<Door["state"], string> = {
  closed: "Porta fechada",
  reinforced: "Porta reforçada",
  open: "Porta aberta",
  destroyed: "Porta destruída",
};

/** Length of a door, in blocks: the gaps in the walls of the pictures. */
const LENGTH = 0.12;

interface DoorProps {
  door: Door;
  layout: Layout;
  at: NonNullable<Link["door"]>;
  /** Damage it takes in this step of the horde. */
  hit: number | null;
}

/** The door over the gap of the wall, with its resistance. */
export function DoorMark({ door, layout, at, hit }: DoorProps) {
  const barred = door.state === "closed" || door.state === "reinforced";
  const thick = door.state === "reinforced" ? "1rem" : "0.7rem";
  const length = at.vertical
    ? { height: `${(LENGTH / layout.rows) * 100}%`, width: thick }
    : { width: `${(LENGTH / layout.columns) * 100}%`, height: thick };
  return (
    <div
      className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
      style={{ ...pointStyle(layout, at.x, at.y), ...length }}
      role="img"
      aria-label={DOOR_LABEL[door.state]}
    >
      <div
        className={cn(
          "size-full rounded-sm",
          BAR[door.state],
          hit !== null && "motion-safe:animate-pulse",
        )}
      />
      <span
        className={cn(
          "absolute flex size-[1.5rem] items-center justify-center rounded-full text-[1.15rem] leading-none",
          barred && "bg-ink ring-2",
          door.state === "reinforced" ? "ring-white" : "ring-amber-500",
          door.state === "open" && "bg-emerald-700",
          door.state === "destroyed" && "bg-rose-700",
        )}
      >
        {barred ? door.hp : <Icon name={door.state === "open" ? "door" : "cross"} />}
      </span>
      {hit !== null && (
        <span className="absolute bottom-full left-1/2 z-20 -translate-x-1/2 animate-pop-in rounded-lg bg-rose-600 px-[0.4rem] text-[1.5rem] leading-tight">
          -{hit}
        </span>
      )}
    </div>
  );
}
