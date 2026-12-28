"use client";

import { BigButton, cn, type BigButtonProps } from "@party-games/ui";
import { useEffect, useState, type ReactNode } from "react";
import { isleLabel } from "./board-map";
import { GuildEmblem, ResourceIcon, SKY, frameStyle } from "./look";
import type { PhaseProps } from "./controller-props";
import { nameOf } from "./controller-props";
import type { PublicView } from "./types";

/* Shared pieces of the phone screen. */

export const WARN = "#9f1239";
/** Tap again within this to confirm. */
const ARMED_MS = 3_000;

/** The content of a phase scrolls; the main action stays at the bottom. */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-1">
        {children}
      </div>
      {footer && <div className="shrink-0 px-1 pt-0.5 pb-1">{footer}</div>}
    </>
  );
}

const TONES = {
  main: "bg-transparent! text-[#2a1b3d]! shadow-none!",
  good: "bg-transparent! text-white! shadow-none!",
  quiet: "bg-transparent! text-white! shadow-none!",
  outline: "bg-transparent! text-[#2a1b3d]! ring-2! ring-[#2a1b3d]/50! shadow-none!",
} as const;

const TONE_FRAME = { main: "buttonGold", good: "buttonGreen", quiet: "buttonNight" } as const;

export function Action({
  tone = "main",
  className,
  style,
  ...props
}: BigButtonProps & { tone?: keyof typeof TONES }) {
  return (
    <BigButton
      className={cn(
        "min-h-13! touch-manipulation rounded-xl! px-3! py-2! text-base! leading-tight",
        TONES[tone],
        className,
      )}
      style={tone === "outline" ? style : { ...frameStyle(TONE_FRAME[tone]), ...style }}
      {...props}
    />
  );
}

/** A choice among a few (resource, player): paper when off, amber when on. */
export function Choice({
  selected = false,
  className,
  style,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex min-h-12 min-w-0 touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-sm font-black leading-tight",
        "ring-2 focus-visible:outline-4 focus-visible:outline-amber-300 disabled:opacity-40",
        selected ? "ring-[#2a1b3d]" : "ring-[#2a1b3d]/25",
        className,
      )}
      style={{ background: selected ? "#ffc93c" : SKY.cream, color: SKY.ink, ...style }}
      {...props}
    />
  );
}

export function Segments<T extends string>({
  ids,
  labels,
  value,
  badges,
  onChange,
}: {
  ids: readonly T[];
  labels: Record<T, string>;
  value: T;
  badges?: Partial<Record<T, number>>;
  onChange(id: T): void;
}) {
  return (
    <div role="tablist" className="grid shrink-0 auto-cols-fr grid-flow-col gap-1 px-1 pt-1">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "relative min-h-11 touch-manipulation rounded-xl text-sm font-black",
            value === id ? "bg-[#fff3dc] text-[#2a1b3d]" : "bg-[#5b3a78] text-white",
          )}
        >
          {labels[id]}
          {(badges?.[id] ?? 0) > 0 && (
            <span className="absolute -top-1 -right-0.5 min-w-5 rounded-full bg-rose-700 px-1 text-xs leading-5 text-white ring-2 ring-white">
              {badges?.[id]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Two taps to do something that cannot be undone. */
export function useArmed() {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (armed === null) return;
    const timer = setTimeout(() => setArmed(null), ARMED_MS);
    return () => clearTimeout(timer);
  }, [armed]);
  const tap = (id: string, fire: () => void) => {
    if (armed !== id) return setArmed(id);
    setArmed(null);
    fire();
  };
  return { armed, tap };
}

/** "[guild] Name", truncated. */
export function Who({ view, players, colors, id }: PhaseProps & { id: string }) {
  const seat = view.seats.find((s) => s.playerId === id);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <GuildEmblem guild={seat?.guild ?? 0} color={colors[id] ?? "#94a3b8"} />
      <span className="truncate">{nameOf(players, id)}</span>
    </span>
  );
}

/** Resource and number of each isle. */
export function IsleChips({ ids, isles }: { ids: readonly string[]; isles: PublicView["isles"] }) {
  return (
    <ul className="flex shrink-0 flex-wrap justify-center gap-1.5">
      {ids.map((id) => {
        const resource = isles[id]?.resource;
        return (
          <li
            key={id}
            className="flex items-center gap-1 rounded-full bg-[#fff3dc] px-2.5 py-1 text-sm font-black text-[#2a1b3d]"
          >
            {resource && <ResourceIcon resource={resource} />}
            {isleLabel(id, isles)}
          </li>
        );
      })}
    </ul>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <h2 className="text-center text-lg font-black leading-tight">{children}</h2>;
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-center text-sm font-bold leading-snug", className)}>{children}</p>;
}

/** Why something cannot be done (on paper). */
export function Blocked({ reason }: { reason: string }) {
  return (
    <span className="block text-sm font-black" style={{ color: WARN }}>
      {reason}
    </span>
  );
}
