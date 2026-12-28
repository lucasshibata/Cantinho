"use client";

import { cn } from "@party-games/ui";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { EMBLEM_ART, FRAME_ART, RESOURCE_ART } from "./art";
import { GUILDS, RESOURCE_NAME } from "./texts";
import { RESOURCES, type Bundle, type Resource } from "./types";
import { useArt } from "./use-art";

/*
 * Shared look of Ventania: pixel art (`art.ts`) and framed parchment over a dusk sky. Resources
 * and guilds are always told apart by color AND shape.
 */
export const SKY = {
  night: "#2b2350",
  dusk: "#5b3a78",
  rose: "#c25b7c",
  peach: "#f2a65a",
  cream: "#fff3dc",
  ink: "#2a1b3d",
} as const;

/** Flat colors that go with the art: `fill` for areas, `dark` for outlines. */
export const RESOURCE_LOOK: Record<Resource, { fill: string; dark: string }> = {
  cloth: { fill: "#d1404a", dark: "#6b1620" },
  copper: { fill: "#d9824a", dark: "#6b3412" },
  seeds: { fill: "#8cc65a", dark: "#30581a" },
  glass: { fill: "#7fd3ea", dark: "#17566c" },
  amber: { fill: "#ffc93c", dark: "#7a5200" },
};

/** A piece of the art; without `label` it is decorative (the text next to it says it all). */
export function Art({
  src,
  label,
  className,
}: {
  src: string;
  label?: string;
  className?: string;
}) {
  const { url, onError } = useArt(src);
  return (
    <img
      src={url}
      onError={onError}
      alt={label ?? ""}
      draggable={false}
      className={cn("inline-block shrink-0 select-none object-contain", className)}
    />
  );
}

/** A piece of the art inside an SVG. */
export function ArtMark({ href, ...props }: ComponentProps<"image"> & { href: string }) {
  const { url, onError } = useArt(href);
  return <image href={url} onError={onError} {...props} />;
}

/** Size with a class (default 1.25em, follows the text). */
export function ResourceIcon({
  resource,
  className,
  label,
}: {
  resource: Resource;
  className?: string;
  label?: string;
}) {
  return (
    <Art
      src={RESOURCE_ART[resource]}
      className={cn("h-[1.25em] w-[1.25em] align-[-0.25em]", className)}
      {...(label ? { label } : {})}
    />
  );
}

/** Same drawing inside another SVG, centered on (x, y). */
export function ResourceMark({
  resource,
  x,
  y,
  size,
}: {
  resource: Resource;
  x: number;
  y: number;
  size: number;
}) {
  return (
    <ArtMark
      href={RESOURCE_ART[resource]}
      x={x - size / 2}
      y={y - size / 2}
      width={size}
      height={size}
    />
  );
}

/** "2 [icon] 1 [icon]": only the resources that are there. */
export function BundleLine({
  value,
  className,
  empty = "nada",
}: {
  value: Bundle;
  className?: string;
  empty?: string;
}) {
  const shown = RESOURCES.filter((r) => value[r] > 0);
  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-center gap-x-[0.5em] font-black tabular-nums",
        className,
      )}
    >
      {shown.length === 0
        ? empty
        : shown.map((r) => (
            <span key={r} className="inline-flex items-center gap-[0.15em]">
              {value[r]}
              <ResourceIcon resource={r} label={RESOURCE_NAME[r]} />
            </span>
          ))}
    </span>
  );
}

/** The guild symbol inside another SVG: cream drawing on the player's color disc. */
export function EmblemMark({
  guild,
  color,
  x,
  y,
  r,
}: {
  guild: number;
  color: string;
  x: number;
  y: number;
  r: number;
}) {
  const emblem = GUILDS[guild]?.emblem ?? "kite";
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={color} stroke={SKY.ink} strokeWidth={r * 0.14} />
      <ArtMark
        href={EMBLEM_ART[emblem]}
        x={-r * 0.74}
        y={-r * 0.74}
        width={r * 1.48}
        height={r * 1.48}
      />
    </g>
  );
}

export function GuildEmblem({
  guild,
  color,
  className,
}: {
  guild: number;
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="-20 -20 40 40"
      className={cn("inline-block h-[1.6em] w-[1.6em] shrink-0 align-[-0.4em]", className)}
      role="img"
      aria-label={GUILDS[guild]?.name}
    >
      <EmblemMark guild={guild} color={color} x={0} y={0} r={17} />
    </svg>
  );
}

/** Slices of each frame, in pixels of its image: top, sides and bottom. */
const FRAME_SLICE: Record<keyof typeof FRAME_ART, string> = {
  paper: "38",
  night: "56",
  gold: "38",
  buttonGold: "34 34 42",
  buttonGreen: "34 34 42",
  buttonNight: "34 34 42",
};

/**
 * A frame painted as a border image over a border of width 0: it takes no room, so the padding
 * must keep the content off it. `--vt-frame` sets the size of the corners (the TV uses its own).
 */
export function frameStyle(frame: keyof typeof FRAME_ART): CSSProperties {
  const size =
    frame === "night" ? "calc(var(--vt-frame, 0.7rem) * 1.5)" : "var(--vt-frame, 0.7rem)";
  return {
    borderStyle: "solid",
    borderWidth: 0,
    borderImage: `url("${FRAME_ART[frame]}") ${FRAME_SLICE[frame]} fill / ${size} stretch`,
  };
}

/** Parchment in a wooden frame; `gold` highlights it (my row, a choice waiting for a second tap). */
export function Paper({
  gold = false,
  className,
  children,
}: {
  gold?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className} style={{ ...frameStyle(gold ? "gold" : "paper"), color: SKY.ink }}>
      {children}
    </div>
  );
}
