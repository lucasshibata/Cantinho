"use client";

import { Icon, cn, type IconName } from "@party-games/ui";
import type { ReactNode } from "react";
import { ITEMS, ZOMBIES, type EventId, type ItemKind, type PerkId, type ZombieKind } from "./constants";
import type { MissionId } from "./map";

/*
 * Flat hand-written silhouettes (viewBox 24). The body follows `currentColor`; details use fixed
 * fills. Sized by the caller (`className`, e.g. "size-8"). Zombies differ by shape, not only color.
 */

const EYE = "#ff3b3b";
const DARK = "#0b0618";
const METAL = "#cbd5e1";
const WOOD = "#d59a5a";
const RED = "#ef4444";
const WHITE = "#ffffff";

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const ZOMBIE_SHAPES: Record<ZombieKind, ReactNode> = {
  // Hunched, head hanging forward, both arms reaching with open claws.
  walker: (
    <>
      <circle cx="13" cy="5.500" r="3.800" fill="currentColor" />
      <path d="M5 9l6-1 2 8-7 1z" fill="currentColor" />
      <path
        d="M10 10l6 4 5-1M20 11l2 2-2 3M8 11l4 6 5 1M17 16l1.500 2-2 1.500M7 16l-3 7M11 16l3 3-1 4"
        strokeWidth="2.200"
        {...line}
      />
      <circle cx="14.800" cy="5" r="1.100" fill={EYE} />
    </>
  ),
  // Low on all fours with a long snout and a raised tail.
  sniffer: (
    <>
      <path d="M3 11h11l2-3h3l4 5-1 2-5-1-2 3H4z" fill="currentColor" />
      <path d="M5 16l-2 6M8 16l1 6M13 16l-1 6M15 16l3 6M3 12L1 6" strokeWidth="2.200" {...line} />
      <circle cx="18" cy="10.500" r="1.100" fill={EYE} />
    </>
  ),
  // A huge round head, mouth wide open, sound waves.
  screamer: (
    <>
      <circle cx="10" cy="10" r="8.500" fill="currentColor" />
      <path d="M7 19h6v4H7z" fill="currentColor" />
      <ellipse cx="11" cy="13" rx="3.500" ry="4.200" fill={DARK} />
      <circle cx="7.500" cy="7" r="1.200" fill={EYE} />
      <circle cx="13" cy="7" r="1.200" fill={EYE} />
      <path d="M20 8q2 4 0 8M22.500 5.500q3 6.500 0 13" strokeWidth="1.600" {...line} />
    </>
  ),
  // Square helmet and a shield-shaped plate.
  armored: (
    <>
      <path d="M7 1h10v8H7z" fill="currentColor" />
      <path d="M2 10h20v5q-2 7-10 9-8-2-10-9z" fill="currentColor" />
      <path d="M8 4h8v2.500H8z" fill={DARK} />
      <path d="M9 4.500h2v1.500H9zM13 4.500h2v1.500h-2z" fill={EYE} />
      <path d="M12 12v9M6 14h12" stroke={DARK} strokeWidth="1.800" />
    </>
  ),
  // Enormous shoulders and fists, tiny head.
  colossus: (
    <>
      <circle cx="12" cy="4" r="2.800" fill="currentColor" />
      <path d="M2 7h20l-2 9h-4l1 8h-4l-1-5-1 5H7l1-8H4z" fill="currentColor" />
      <circle cx="2.800" cy="17" r="2.800" fill="currentColor" />
      <circle cx="21.200" cy="17" r="2.800" fill="currentColor" />
      <path d="M10.400 3.300h1.200v1.200h-1.200zM12.600 3.300h1.200v1.200h-1.200z" fill={EYE} />
    </>
  ),
};

const ITEM_SHAPES: Record<ItemKind, ReactNode> = {
  fist: <path d="M4 9q0-3 3-3 1-2 3.500-1 2-1.500 4 0 3-.500 3.500 2 2.500 1 2 4-.500 5-4 7v3H8v-3q-4-3-4-9zM8 6v5M11.500 5v6M15 5.500V11" strokeWidth="2" {...line} />,
  pipe: <path d="M4 20L20 4M3 17l4 4M17 3l4 4" strokeWidth="3" {...line} />,
  knife: (
    <>
      <path d="M22 2L9 11l4 4q7-5 9-13z" fill={METAL} />
      <path d="M11 13l-8 8" strokeWidth="4" {...line} />
    </>
  ),
  crowbar: <path d="M5 21L17 7q1-4 5-2M3 19l4 4" strokeWidth="2.600" {...line} />,
  bat: <path d="M3.500 20.500L9 15" strokeWidth="2.500" stroke={WOOD} fill="none" />,
  axe: (
    <>
      <path d="M5 22L17 6" stroke={WOOD} strokeWidth="3" strokeLinecap="round" />
      <path d="M11 4q6-4 11 2l-3 8q-2-5-8-10z" fill={METAL} />
    </>
  ),
  chainsaw: (
    <>
      <path d="M2 10h9v10H2z" fill="currentColor" />
      <path d="M11 12h9q4 3 0 6h-9z" fill={METAL} />
      <path d="M12 11l2-2 2 2 2-2 2 2M4 10V6h6v4" strokeWidth="1.800" {...line} />
    </>
  ),
  pistol: <path d="M2 6h20v5H12l-1 3H9l-1 7H3l2-10H2z" fill="currentColor" />,
  shotgun: (
    <>
      <path d="M9 8h14v2.500H9zM9 11.500h14V14H9z" fill={METAL} />
      <path d="M1 12l8-4v7l-6 4z" fill={WOOD} />
    </>
  ),
  crossbow: (
    <>
      <path d="M13 2q10 10 0 20" strokeWidth="2.200" {...line} />
      <path d="M13 2v20" stroke={METAL} strokeWidth="1" />
      <path d="M2 12h20M18 9l4 3-4 3" strokeWidth="2.200" {...line} />
    </>
  ),
  rifle: (
    <>
      <path d="M1 14l7-3h15v2.500H13l-2 4H9l1-4H8l-5 5z" fill="currentColor" />
      <path d="M9 7h8v2.500H9zM11 9h1.500v3H11z" fill={METAL} />
    </>
  ),
  bandage: (
    <>
      <path d="M2 16L16 2l6 6L8 22z" fill={WOOD} />
      <path d="M8 10l6-2 2 6-6 2z" fill={WHITE} />
    </>
  ),
  medkit: (
    <>
      <path d="M2 7h20v14H2z" fill={WHITE} />
      <path d="M8 7V3h8v4" strokeWidth="2" {...line} />
      <path d="M10 10h4v3h3v4h-3v3h-4v-3H7v-4h3z" fill={RED} />
    </>
  ),
  energy: (
    <>
      <path d="M6 4h12v18H6z" fill="currentColor" />
      <path d="M13 6l-5 8h4l-1 6 5-8h-4z" fill="#ffd60a" />
    </>
  ),
  ammo: (
    <>
      <path d="M3 9q3-10 6 0v8H3zM15 9q3-10 6 0v8h-6zM9 9q3-10 6 0v8H9z" fill="#eab308" />
      <path d="M2 18h20v4H2z" fill="currentColor" />
    </>
  ),
  fuel: (
    <>
      <path d="M4 7l4-5h12v20H4z" fill={RED} />
      <path d="M8 11l8 8M16 11l-8 8" stroke={WHITE} strokeWidth="2" />
    </>
  ),
  planks: (
    <>
      <path d="M2 4h20v4H2zM2 10h20v4H2zM2 16h20v4H2z" fill={WOOD} />
      <path d="M5 5v2M19 11v2M5 17v2" stroke={DARK} strokeWidth="2" />
    </>
  ),
  molotov: (
    <>
      <path d="M9 9h6v3l2 3v8H7v-8l2-3z" fill="currentColor" />
      <path d="M10 9V7h4v2z" fill={WHITE} />
      <path d="M12 1q6 5 0 7-5-2 0-7z" fill="#f97316" />
    </>
  ),
  alarm: (
    <>
      <circle cx="12" cy="13" r="8" fill="currentColor" />
      <path d="M2 7l5-5M22 7l-5-5M7 19l-3 4M17 19l3 4" strokeWidth="2.200" {...line} />
      <path d="M12 8v5l4 2" stroke={DARK} strokeWidth="2" fill="none" />
    </>
  ),
  vest: <path d="M4 2h5q3 6 6 0h5v7l1 2v11H3V11l1-2z" fill="currentColor" />,
  flashlight: (
    <>
      <path d="M2 9h11l3-3h3v12h-3l-3-3H2z" fill="currentColor" />
      <path
        d="M21 8l2-2M21 12h3M21 16l2 2"
        stroke="#ffd60a"
        strokeWidth="1.800"
        strokeLinecap="round"
      />
    </>
  ),
  antenna: (
    <>
      <path d="M12 9L6 23M12 9l6 14M8 18h8M9.500 14h5" strokeWidth="2" {...line} />
      <circle cx="12" cy="8" r="2.200" fill="currentColor" />
      <path
        d="M7 4q-3 4 0 8M17 4q3 4 0 8M4 2q-5 6 0 12M20 2q5 6 0 12"
        strokeWidth="1.400"
        {...line}
      />
    </>
  ),
  key: (
    <>
      <circle cx="7" cy="8" r="4.500" strokeWidth="3" {...line} />
      <path d="M10 11l10 10M16 17l3-3M19 20l3-3" strokeWidth="3" {...line} />
    </>
  ),
  canister: (
    <>
      <path d="M4 8l4-4h8l4 4v14H4z" fill="currentColor" />
      <path d="M9 4V1h6v3" strokeWidth="2" {...line} />
      <path d="M12 10q5 6 0 8-5-2 0-8z" fill="#eab308" />
    </>
  ),
  sample: (
    <>
      <path d="M8 2h8v3h-1v13a3 3 0 0 1-6 0V5H8z" fill={WHITE} />
      <path d="M10 11h4v7a2 2 0 0 1-4 0z" fill="#22c55e" />
      <path d="M8 2h8v3h-1v13a3 3 0 0 1-6 0V5H8z" strokeWidth="1.500" {...line} />
    </>
  ),
};

function Glyph({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      role="img"
      aria-label={label}
      className={cn("inline-block shrink-0", className)}
    >
      {children}
    </svg>
  );
}

export function ZombieGlyph({ kind, className }: { kind: ZombieKind; className?: string }) {
  return (
    <Glyph label={ZOMBIES[kind].name} className={className}>
      {ZOMBIE_SHAPES[kind]}
    </Glyph>
  );
}

export function ItemGlyph({ kind, className }: { kind: ItemKind; className?: string }) {
  return (
    <Glyph label={ITEMS[kind].name} className={className}>
      {/* The bat is a thick tapered club: a fill on top of its handle. */}
      {kind === "bat" && <path d="M8 13L17 3q4-1 4 4L11 16z" fill={WOOD} />}
      {ITEM_SHAPES[kind]}
    </Glyph>
  );
}

/** A bus seen from the side. */
export function BusGlyph({ className }: { className?: string }) {
  return (
    <Glyph label="Ônibus" className={className}>
      <path d="M1 5h20l2 6v8H1z" fill="currentColor" />
      <path d="M3 7h4v4H3zM8.500 7h4v4h-4zM14 7h4v4h-4z" fill={DARK} />
      <circle cx="6" cy="19" r="2.500" fill={DARK} />
      <circle cx="17.500" cy="19" r="2.500" fill={DARK} />
    </Glyph>
  );
}

const OBJECTIVE: Readonly<Record<Exclude<MissionId, "bus">, { icon: IconName; label: string }>> = {
  radio: { icon: "signal", label: "Instalar as peças aqui" },
  sample: { icon: "flask", label: "Entregar as amostras aqui" },
};

/** Marks where the mission items are taken to. */
export function ObjectiveGlyph({ mission, className }: { mission: MissionId; className?: string }) {
  if (mission === "bus") return <BusGlyph className={className} />;
  const { icon, label } = OBJECTIVE[mission];
  return <Icon name={icon} label={label} className={className} />;
}

export const PERK_ICON: Readonly<Record<PerkId, IconName>> = { energy: "zap", health: "heart", dice: "dice" };

export const EVENT_ICON: Readonly<Record<EventId, IconName>> = {
  silence: "mute",
  car_alarm: "bell",
  fog: "eyeOff",
  blackout: "plug",
  rain: "water",
  box: "chest",
  adrenaline: "zap",
  hinges: "door",
  restless: "run",
  roadblock: "cross",
  cry: "sound",
  breath: "heart",
};
