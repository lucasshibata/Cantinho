import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { GUILDS, RESOURCE_NAME, type Emblem } from "./texts";
import { RESOURCES, type Bundle, type Resource } from "./types";

/*
 * Shared look of Ventania: cut paper over a dusk sky, flat colors only (no gradients), original SVG.
 * Resources and guilds are always told apart by color AND shape.
 */
export const SKY = {
  night: "#2b2350",
  dusk: "#5b3a78",
  rose: "#c25b7c",
  peach: "#f2a65a",
  cream: "#fff3dc",
  ink: "#2a1b3d",
} as const;

/** `fill`: paper color; `dark`: outline and details. */
export const RESOURCE_LOOK: Record<Resource, { fill: string; dark: string }> = {
  cloth: { fill: "#e86a92", dark: "#7d2145" },
  copper: { fill: "#d9824a", dark: "#6b3412" },
  seeds: { fill: "#8cc65a", dark: "#30581a" },
  glass: { fill: "#7fd3ea", dark: "#17566c" },
  amber: { fill: "#ffc93c", dark: "#7a5200" },
};

/** Drawn in a 40 x 40 box. */
function ResourceShape({ resource }: { resource: Resource }) {
  const { fill, dark } = RESOURCE_LOOK[resource];
  const line = {
    stroke: dark,
    strokeWidth: 2.5,
    strokeLinejoin: "round",
    strokeLinecap: "round",
  } as const;
  switch (resource) {
    case "cloth": // folded cloth with stitches
      return (
        <g {...line}>
          <path d="M5 12 28 6l8 7v19L13 36 5 29Z" fill={fill} />
          <path d="M5 12l8 7 23-6M13 19v17" fill="none" />
          <path d="M18 25l12-3M18 31l12-3" fill="none" strokeDasharray="3 4" stroke={SKY.cream} />
        </g>
      );
    case "copper": // ingot
      return (
        <g {...line}>
          <path d="M12 12h16l9 18H3Z" fill={fill} />
          <path d="M12 12l3 9h10l3-9M15 21l-4 9M25 21l4 9" fill="none" />
        </g>
      );
    case "seeds": // sprout
      return (
        <g {...line}>
          <path d="M20 36V20" fill="none" />
          <path d="M20 21C8 22 4 14 4 6c11-1 16 5 16 15Z" fill={fill} />
          <path d="M20 26c0-10 6-14 16-13 0 9-6 14-16 13Z" fill={fill} />
        </g>
      );
    case "glass": // bottle
      return (
        <g {...line}>
          <path d="M16 4h8v9c7 3 9 7 9 13 0 7-4 10-13 10S7 33 7 26c0-6 2-10 9-13Z" fill={fill} />
          <path d="M14 25c0-4 1-5 4-7" fill="none" stroke={SKY.cream} />
        </g>
      );
    case "amber": // faceted drop
      return (
        <g {...line}>
          <path d="M20 3 34 17v9L20 37 6 26v-9Z" fill={fill} />
          <path d="M6 17l14 5 14-5M20 22v15" fill="none" />
        </g>
      );
  }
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
    <svg
      viewBox="0 0 40 40"
      className={cn("inline-block h-[1.25em] w-[1.25em] shrink-0 align-[-0.25em]", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <ResourceShape resource={resource} />
    </svg>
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
    <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 40})`}>
      <ResourceShape resource={resource} />
    </g>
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

/** Centered on (0, 0), about 20 units wide. */
const EMBLEM_PATH: Record<Emblem, string> = {
  kite: "M0-11 8-2 0 9-8-2ZM0 9l-3 4M0 9l3 4",
  bell: "M-8 6c3-3 1-13 8-14 7 1 5 11 8 14ZM-2.5 9.5h5",
  moon: "M4-10A10 10 0 1 0 9 6 9 9 0 0 1 4-10Z",
  leaf: "M-8 9C-10-4 0-10 9-9 10 2 4 10-6 6M-9 11 2-2",
  key: "M-3-3a5 5 0 1 0-4 4L4 11H8V7H5V4Z",
  star: "M0-11 3-3.5 11-3 5 2 7 10 0 5.5-7 10-5 2-11-3-3-3.5Z",
};

/** The guild symbol inside another SVG: dark drawing on the player's color disc. */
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
      <circle r={r} fill={color} stroke={SKY.cream} strokeWidth={r * 0.14} />
      <path
        d={EMBLEM_PATH[emblem]}
        transform={`scale(${r / 17})`}
        fill={SKY.cream}
        stroke={SKY.ink}
        strokeWidth={2.6}
        strokeLinejoin="round"
        strokeLinecap="round"
        style={{ paintOrder: "stroke" }}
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

/** Cream paper sheet with a hard "cut" shadow. */
export function Paper({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn("rounded-2xl shadow-[0_5px_0_0_rgba(20,10,35,0.45)]", className)}
      style={{ background: SKY.cream, color: SKY.ink }}
    >
      {children}
    </div>
  );
}
