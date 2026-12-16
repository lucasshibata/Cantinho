"use client";

import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { COLOR_LABEL, MarkerView, PIECE_ART, StoneView } from "./stone-view";
import type { Color, Source } from "./types";
import { COLORS } from "./types";

export interface PilesViewProps {
  factories: readonly (readonly Color[])[];
  center: readonly Color[];
  markerInCenter: boolean;
  /** TV: what the player on turn is eyeing (ring + `focusBadge`). */
  focus?: { source: Source | null; color: Color | null } | null;
  focusBadge?: ReactNode;
  /** Phone: the picked group (every stone of that color in that source lights up). */
  selected?: { source: Source; color: Color } | null;
  /** Phone: tap on a stone picks (source, color). */
  onPick?: (source: Source, color: Color) => void;
  /** Keep every pile on one row (TV band). */
  nowrap?: boolean;
  className?: string;
}

/** Piles use `--pstone` when set, else `--stone`. */
const U = "var(--pstone, var(--stone))";
const SIZE = U;
const GAP = `calc(${U} * 0.1)`;

type Active = { source: Source; color: Color } | null;

export function PilesView({
  factories,
  center,
  markerInCenter,
  focus,
  focusBadge,
  selected,
  onPick,
  nowrap = false,
  className,
}: PilesViewProps) {
  const active: Active =
    selected ?? (focus && focus.color !== null && focus.source !== null ? { source: focus.source, color: focus.color } : null);
  const eyeing = (source: Source) => !!focus && focus.source === source;

  const stoneNode = (source: Source, color: Color, key: number) => {
    const isLit = !!active && active.source === source && active.color === color;
    const dim = !!active && active.source === source && !isLit;
    const stone = <StoneView color={color} size={SIZE} highlight={isLit} dim={dim} />;
    if (!onPick) return <span key={key}>{stone}</span>;
    const where = source === "center" ? "meio" : `forno ${source + 1}`;
    return (
      <button
        key={key}
        type="button"
        aria-label={`Pegar ${COLOR_LABEL[color]} do ${where}`}
        onClick={() => onPick(source, color)}
        className="touch-manipulation"
        style={{ padding: `calc(${U} * 0.06)`, margin: `calc(${U} * -0.06)` }}
      >
        {stone}
      </button>
    );
  };

  const badge = (
    <span className="absolute -right-2 -top-2 z-10" style={{ fontSize: `calc(${U} * 0.7)` }}>
      {focusBadge}
    </span>
  );

  const groups = COLORS.map((color) => ({ color, count: center.filter((c) => c === color).length })).filter(
    (g) => g.count > 0,
  );

  return (
    <div
      className={cn("flex items-center", nowrap ? "flex-nowrap" : "flex-wrap", className)}
      style={{ gap: `calc(${U} * 0.4)` }}
    >
      {factories.map((pile, i) => (
        <div
          key={i}
          className={cn(
            "relative isolate grid grid-cols-2 place-items-center rounded-full",
            eyeing(i) && "ring-4 ring-amber-300",
            pile.length === 0 && "opacity-40",
          )}
          style={{ gap: GAP, padding: `calc(${U} * 0.25)` }}
          role="group"
          aria-label={`Forno ${i + 1}`}
        >
          {/* Furnace plate: a bit larger than the box and out of the flow, so sizes stay the same. */}
          <img
            src={PIECE_ART.furnace}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute -z-10 max-w-none"
            style={{ inset: `calc(${U} * -0.15)`, width: `calc(100% + ${U} * 0.3)`, height: `calc(100% + ${U} * 0.3)` }}
          />
          {pile.length === 0
            ? Array.from({ length: 4 }, (_, k) => <StoneView key={k} color={null} size={SIZE} faint />)
            : pile.map((color, k) => stoneNode(i, color, k))}
          {eyeing(i) && focusBadge ? badge : null}
        </div>
      ))}
      <div
        className={cn(
          "relative flex flex-wrap items-center rounded-2xl bg-emerald-900/80 ring-2",
          eyeing("center") ? "ring-4 ring-amber-300" : "ring-white/25",
        )}
        style={{ gap: GAP, padding: `calc(${U} * 0.25)`, minWidth: SIZE, minHeight: `calc(${U} * 1.5)` }}
        role="group"
        aria-label="Meio"
      >
        {markerInCenter && <MarkerView size={SIZE} />}
        {groups.map(({ color, count }) => {
          const isLit = !!active && active.source === "center" && active.color === color;
          const dim = !!active && active.source === "center" && !isLit;
          const inner = (
            <span
              className="inline-flex items-center gap-1 font-black text-white"
              style={{ fontSize: `calc(${U} * 0.5)` }}
            >
              <StoneView color={color} size={SIZE} highlight={isLit} dim={dim} />
              <span className="tabular-nums">×{count}</span>
            </span>
          );
          return onPick ? (
            <button
              key={color}
              type="button"
              aria-label={`Pegar ${count} ${COLOR_LABEL[color]} do meio`}
              onClick={() => onPick("center", color)}
              className="touch-manipulation rounded-lg"
              style={{ padding: `calc(${U} * 0.06)` }}
            >
              {inner}
            </button>
          ) : (
            <span key={color}>{inner}</span>
          );
        })}
        {!markerInCenter && groups.length === 0 && (
          <span className="px-2 font-bold text-white/80" style={{ fontSize: `calc(${U} * 0.45)` }}>
            Meio vazio
          </span>
        )}
        {eyeing("center") && focusBadge ? badge : null}
      </div>
    </div>
  );
}
