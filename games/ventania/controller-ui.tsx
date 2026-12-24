"use client";

import { BigButton, cn, type BigButtonProps } from "@party-games/ui";
import type { ReactNode } from "react";
import { SKY } from "./look";

/* Shared pieces of the phone screen. */

export const WARN = "#9f1239";

/** The content of a phase scrolls; the main action stays at the bottom. */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-1">
        {children}
      </div>
      {footer && <div className="shrink-0 px-1 pt-0.5 pb-1">{footer}</div>}
    </>
  );
}

const TONES = {
  main: "bg-amber-300! text-[#2a1b3d]! shadow-[0_4px_0_0_#92600a]!",
  good: "bg-emerald-700! text-white! shadow-[0_4px_0_0_#064e3b]!",
  quiet: "bg-[#2b2350]! text-white! ring-2! ring-[#fff3dc]/60! shadow-none!",
  outline: "bg-transparent! text-[#2a1b3d]! ring-2! ring-[#2a1b3d]/50! shadow-none!",
} as const;

export function Action({
  tone = "main",
  className,
  ...props
}: BigButtonProps & { tone?: keyof typeof TONES }) {
  return (
    <BigButton
      className={cn(
        "min-h-12! rounded-xl! px-3! py-2! text-base! leading-tight",
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}

/** A choice among a few (resource, sector, player): paper when off, amber when on. */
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

export function Title({ children }: { children: ReactNode }) {
  return <h2 className="text-center text-lg font-black leading-tight">{children}</h2>;
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-center text-sm font-bold leading-snug", className)}>{children}</p>;
}
