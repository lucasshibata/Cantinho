"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useState, type ReactNode } from "react";
import { LAST_CALL_MS, WEAPONS, isWeapon, type ItemKind } from "./constants";
import { chanceText, plural } from "./controller-logic";
import type { Item } from "./types";

const TONES = {
  main: "bg-violet-600 ring-violet-300",
  good: "bg-emerald-700 ring-emerald-300",
  bad: "bg-rose-700 ring-rose-300",
  quiet: "bg-ink-3 ring-white/30",
  on: "bg-pop-yellow text-ink ring-white",
} as const;

export type Tone = keyof typeof TONES;

interface ActionProps {
  tone?: Tone;
  /** Why it can't be used: looks disabled but still answers a tap. */
  reason?: string | null;
  /** Waiting for the server. */
  locked?: boolean;
  explain?: (message: string) => void;
  onClick(): void;
  /** Extra classes that don't clash with the base ones. */
  className?: string;
  children: ReactNode;
}

export function Action({
  tone = "quiet",
  reason = null,
  locked,
  explain,
  onClick,
  className,
  children,
}: ActionProps) {
  return (
    <button
      type="button"
      disabled={locked}
      aria-disabled={reason !== null}
      onClick={() => (reason === null ? onClick() : explain?.(reason))}
      className={cn(
        "flex min-h-14 w-full shrink-0 touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2 text-center text-xl leading-tight ring-2 disabled:opacity-50",
        reason === null
          ? `${TONES[tone]} active:brightness-75`
          : "bg-zinc-700 text-zinc-200 ring-zinc-500",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Energy and noise of an option, as the server sent them. */
export function Cost({ energy, noise }: { energy: number; noise?: number }) {
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-3 text-base leading-tight">
      <span>
        <Icon name="zap" /> {energy} de energia
      </span>
      {noise !== undefined && (
        <span>
          <Icon name="sound" /> {noise === 0 ? "sem barulho" : `${noise} de barulho`}
        </span>
      )}
    </span>
  );
}

/** Counts down locally from the duration the server sent; restarts when `restartKey` changes. */
export function useCountdown(remainingMs: number | null, restartKey: number): number {
  const [left, setLeft] = useState(remainingMs ?? 0);
  useEffect(() => {
    if (remainingMs === null) return;
    setLeft(remainingMs);
    const start = performance.now();
    const id = setInterval(
      () => setLeft(Math.max(0, remainingMs - (performance.now() - start))),
      200,
    );
    return () => clearInterval(id);
  }, [remainingMs, restartKey]);
  return left;
}

export function Clock({ remainingMs, stepSeq }: { remainingMs: number | null; stepSeq: number }) {
  const left = useCountdown(remainingMs, stepSeq);
  if (remainingMs === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= LAST_CALL_MS;
  return (
    <span
      role="timer"
      aria-label={plural(seconds, "segundo", "segundos")}
      className={cn(
        "shrink-0 rounded-xl px-2 py-1 text-2xl leading-none tabular-nums",
        late ? "animate-pulse bg-rose-600" : "bg-ink",
      )}
    >
      <Icon name="timer" /> {seconds}
    </span>
  );
}

/** Numbers of a weapon, in one or two lines. */
export function WeaponFacts({ kind }: { kind: ItemKind }) {
  if (!isWeapon(kind)) return null;
  const w = WEAPONS[kind];
  const reach = w.range === 0 ? "corpo a corpo" : `alcance ${w.minRange} a ${w.range}`;
  return (
    <p className="text-base leading-tight text-white/75">
      {plural(w.dice, "dado", "dados")}, acerta com {chanceText(w.hits)}, {w.damage} de dano,
      barulho {w.noise}, {reach}
    </p>
  );
}

export function chargesText({ kind, charges }: Item): string | null {
  if (charges === null) return null;
  if (kind === "vest") return `Ainda absorve ${charges} de dano`;
  const max = isWeapon(kind) ? WEAPONS[kind].charges : null;
  return max === null ? `Cargas: ${charges}` : `Cargas: ${charges} de ${max}`;
}

/** Panel above the screen, from the bottom, within reach of the thumb. */
export function SheetFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/70"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col gap-2 rounded-t-3xl bg-ink-2 p-3 text-white ring-2 ring-white/30">
        <div className="flex shrink-0 items-center gap-2">
          <h2 className="min-w-0 flex-1 text-2xl leading-tight text-pop-yellow">{title}</h2>
          {onClose && (
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-2xl bg-ink-3 text-2xl ring-2 ring-white/30"
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-0.5">{children}</div>
      </div>
    </div>
  );
}
