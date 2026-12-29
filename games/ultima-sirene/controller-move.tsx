"use client";

import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { placeName, waysBySide, type Way } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import type { PlaceId, Side } from "./map";
import type { Actions } from "./types";

const ARROWS: Readonly<Record<Side, { label: string; cell: string; turn: string }>> = {
  top: { label: "Para cima", cell: "col-start-2 row-start-1", turn: "rotate-90" },
  left: { label: "Para a esquerda", cell: "col-start-1 row-start-2", turn: "" },
  right: { label: "Para a direita", cell: "col-start-3 row-start-2", turn: "rotate-180" },
  bottom: { label: "Para baixo", cell: "col-start-2 row-start-3", turn: "-rotate-90" },
};
const SIDES = Object.keys(ARROWS) as Side[];

const BUTTON =
  "flex min-w-0 touch-manipulation select-none flex-col items-center justify-center rounded-2xl px-1 text-center leading-tight ring-2 disabled:opacity-50";

/** Green to walk, amber to open the door in the way, gray when it can't be done. */
const toneOf = (way: Way): string => {
  if (way.blocked !== null) return "bg-zinc-700 text-zinc-300 ring-zinc-500";
  return way.input.type === "open"
    ? "bg-amber-700 ring-amber-300 active:brightness-75"
    : "bg-emerald-700 ring-emerald-300 active:brightness-75";
};

type MovePadProps = Pick<PanelProps, "send" | "locked" | "explain"> & {
  actions: Actions;
  place: PlaceId;
};

/** The four arrows. One way on that side: goes at once (or opens the door). More than one: asks which. */
export function MovePad({ actions, place, send, locked, explain }: MovePadProps) {
  const [asked, setAsked] = useState<Side | null>(null);
  const ways = waysBySide(actions);

  const take = (way: Way) => {
    setAsked(null);
    if (way.blocked !== null) explain(way.blocked);
    else send(way.input);
  };

  if (asked && ways[asked].length > 1) {
    return (
      <section
        aria-label={ARROWS[asked].label}
        className="flex flex-col gap-2 rounded-2xl bg-ink-2 p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xl leading-tight text-pop-yellow">{ARROWS[asked].label}: qual caminho?</p>
          <button
            type="button"
            aria-label="Voltar às setas"
            onClick={() => setAsked(null)}
            className="flex size-12 shrink-0 touch-manipulation items-center justify-center rounded-2xl bg-ink-3 text-2xl ring-2 ring-white/30"
          >
            <Icon name="close" />
          </button>
        </div>
        {ways[asked].map((way) => (
          <button
            key={way.to}
            type="button"
            disabled={locked}
            aria-disabled={way.blocked !== null}
            onClick={() => take(way)}
            className={cn(BUTTON, "min-h-14 text-xl", toneOf(way))}
          >
            {way.input.type === "open" && "Abrir porta: "}
            {placeName(way.to)}
          </button>
        ))}
      </section>
    );
  }

  return (
    <section aria-label="Mover" className="grid grid-cols-3 grid-rows-[repeat(3,4.75rem)] gap-2">
      <p className="col-start-2 row-start-2 flex flex-col items-center justify-center rounded-2xl bg-ink-2 px-1 text-center text-base leading-tight">
        {placeName(place)}
        <span className="text-pop-yellow">
          <Icon name="zap" label="Energia para andar" /> {actions.moves[0]?.energy ?? 0}
        </span>
      </p>
      {SIDES.map((side) => {
        const [first, ...others] = ways[side];
        const { label, cell, turn } = ARROWS[side];
        if (!first)
          return (
            <span
              key={side}
              aria-hidden="true"
              className={cn(cell, "flex items-center justify-center rounded-2xl bg-ink/40 text-3xl text-white/20")}
            >
              <Icon name="back" className={turn} />
            </span>
          );
        const many = others.length > 0;
        // With a choice to make, the arrow is as good as its best way.
        const best = ways[side].find((w) => w.blocked === null) ?? first;
        const door = !many && first.input.type === "open";
        return (
          <button
            key={side}
            type="button"
            disabled={locked}
            aria-disabled={best.blocked !== null}
            aria-label={`${label}: ${many ? `${others.length + 1} caminhos` : `${door ? "abrir porta, " : ""}${placeName(first.to)}`}`}
            onClick={() => (many ? setAsked(side) : take(first))}
            className={cn(BUTTON, cell, "text-base", toneOf(best))}
          >
            <span className="flex items-center gap-1 text-3xl leading-none">
              <Icon name="back" className={turn} />
              {door && <Icon name="door" className="text-2xl" />}
            </span>
            {many ? `${others.length + 1} caminhos` : placeName(first.to)}
          </button>
        );
      })}
    </section>
  );
}
