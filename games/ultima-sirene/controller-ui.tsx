"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useState, type ReactNode } from "react";
import { plural } from "./controller-logic";
import { ActionIcon } from "./glyphs";
import { plate } from "./plates";

const TONES = {
  main: "",
  good: "",
  bad: "",
  quiet: "",
  on: "text-ink",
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
  /** One 44px line (icon, name, cost), for the grid of actions; wraps only if the name needs it. */
  compact?: boolean;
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
  compact,
  className,
  children,
}: ActionProps) {
  return (
    <button
      type="button"
      disabled={locked}
      aria-disabled={reason !== null}
      onClick={() => (reason === null ? onClick() : explain?.(reason))}
      style={plate(reason === null ? tone : "off")}
      className={cn(
        "flex w-full min-w-0 shrink-0 touch-manipulation select-none items-center justify-center text-center leading-tight disabled:opacity-50",
        compact
          ? "min-h-11 flex-row flex-wrap gap-x-1.5 px-2 pb-1.5 pt-0.5 text-base [@media(max-height:300px)]:gap-x-1 [@media(max-height:300px)]:px-1 [@media(max-height:300px)]:pb-1 [@media(max-height:300px)]:[&_img]:size-[1.1em] [@media(max-height:300px)]:min-h-10"
          : "min-h-14 flex-col gap-1 px-3 pb-3 pt-2 text-xl",
        reason === null
          ? `${TONES[tone]} active:brightness-75`
          : "text-zinc-200",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Energy and noise of an option, as the server sent them. `short`: only icons and numbers. */
export function Cost({
  energy,
  noise,
  short,
}: {
  energy: number;
  noise?: number;
  short?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex flex-wrap items-center justify-center text-base leading-tight",
        short ? "gap-x-1.5" : "gap-x-3",
      )}
    >
      {energy === 0 ? (
        <span>De graça</span>
      ) : (
        <span>
          <ActionIcon id="energy" label={short ? "Energia" : undefined} /> {energy}
          {!short && " de energia"}
        </span>
      )}
      {noise !== undefined && !(short && noise === 0) && (
        <span>
          <ActionIcon id="noise" label={short ? "Barulho" : undefined} />{" "}
          {short ? noise : noise === 0 ? "sem barulho" : `${noise} de barulho`}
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

const HURRY_MS = 3_000;

export function Clock({ remainingMs, stepSeq }: { remainingMs: number | null; stepSeq: number }) {
  const left = useCountdown(remainingMs, stepSeq);
  if (remainingMs === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= HURRY_MS;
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

/** Width of a card opened large: the whole height of a phone lying down. */
export const BIG_CARD = "min(70vw, 20rem, calc((100dvh - 1rem) * 5 / 7))";

/** On a very low screen the buttons beside a card take one line each, so all of them show. */
const SHORT_BUTTONS =
  "[@media(max-height:300px)]:gap-1.5 [@media(max-height:300px)]:[&>button]:min-h-11 [@media(max-height:300px)]:[&>button]:flex-row [@media(max-height:300px)]:[&>button]:flex-wrap [@media(max-height:300px)]:[&>button]:gap-x-2 [@media(max-height:300px)]:[&>button]:py-0.5";

/** A card large on one side and what goes with it on the other (below, when upright). */
export function CardOverlay({
  label,
  card,
  onBackdrop,
  children,
}: {
  label: string;
  card: ReactNode;
  /** Tap anywhere to close. */
  onBackdrop?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onBackdrop}
      className="fixed inset-0 z-40 flex touch-manipulation flex-col items-center justify-center gap-3 bg-black/85 p-2 text-white landscape:flex-row landscape:px-[max(0.5rem,env(safe-area-inset-left))]"
    >
      <div className="shrink-0">{card}</div>
      <div
        className={cn(
          "flex min-h-0 w-full max-w-xs min-w-0 flex-col gap-2 overflow-y-auto p-0.5 landscape:max-h-full",
          SHORT_BUTTONS,
        )}
      >
        {children}
      </div>
    </div>
  );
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
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col gap-2 rounded-t-3xl bg-ink-2 p-3 text-white ring-2 ring-white/30 landscape:max-h-[98dvh] landscape:max-w-2xl landscape:p-2">
        <div className="flex shrink-0 items-center gap-2">
          <h2 className="min-w-0 flex-1 text-2xl leading-tight text-pop-yellow">{title}</h2>
          {onClose && (
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              style={plate("square-quiet")}
              className="flex size-12 shrink-0 touch-manipulation items-center justify-center text-2xl active:brightness-75"
            >
              <ActionIcon id="cancel" className="size-6" />
            </button>
          )}
        </div>
        {/* Lying down there is little height: the buttons go two by two, the texts take the whole row. */}
        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto p-0.5 landscape:grid landscape:grid-cols-2 landscape:content-start landscape:[&>div]:col-span-2 landscape:[&>p]:col-span-2 landscape:[&>ul]:col-span-2">
          {children}
        </div>
      </div>
    </div>
  );
}
