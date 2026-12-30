"use client";

import { Icon, cn } from "@party-games/ui";
import { shortName, waysBySide, type Way } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { placeOf, type BuildingId, type PlaceId, type Side } from "./map";
import type { Actions } from "./types";

const ARROWS: Readonly<Record<Side, { label: string; cell: string; turn: string }>> = {
  top: { label: "Para cima", cell: "col-start-2 row-start-1", turn: "rotate-90" },
  left: { label: "Para a esquerda", cell: "col-start-1 row-start-2", turn: "" },
  right: { label: "Para a direita", cell: "col-start-3 row-start-2", turn: "rotate-180" },
  bottom: { label: "Para baixo", cell: "col-start-2 row-start-3", turn: "-rotate-90" },
};
const SIDES = Object.keys(ARROWS) as Side[];

const BUTTON =
  "flex min-h-11 min-w-0 touch-manipulation select-none flex-col items-center justify-center overflow-hidden rounded-2xl px-0.5 text-center text-sm leading-none [@media(max-width:640px)]:text-xs ring-2 disabled:opacity-50";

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
  /** Houses nobody opened yet. */
  unexplored: readonly BuildingId[];
};

/** The four arrows, as a cross: each goes at once (or opens the door). */
export function MovePad({ actions, place, unexplored, send, locked, explain }: MovePadProps) {
  const ways = waysBySide(actions);
  const energy = actions.moves[0]?.energy ?? 0;

  const take = (way: Way) => {
    if (way.blocked !== null) explain(way.blocked);
    else send(way.input);
  };

  return (
    <section
      aria-label="Mover"
      className="grid grid-cols-3 grid-rows-[repeat(3,4.75rem)] gap-1 p-0.5 landscape:h-full landscape:min-h-0 landscape:grid-rows-[repeat(3,minmax(2.75rem,1fr))]"
    >
      <p className="col-start-2 row-start-2 flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-2xl bg-ink-2 px-0.5 text-center text-sm leading-none [@media(max-width:640px)]:text-xs">
        <span className="line-clamp-1">{shortName(place)}</span>
        <span className="text-pop-yellow">
          {energy === 0 ? (
            "De graça"
          ) : (
            <>
              <Icon name="zap" label="Energia para andar" /> {energy}
            </>
          )}
        </span>
      </p>
      {SIDES.map((side) => {
        const way = ways[side];
        const { label, cell, turn } = ARROWS[side];
        if (!way)
          return (
            <span
              key={side}
              aria-hidden="true"
              className={cn(
                cell,
                "flex items-center justify-center rounded-2xl bg-ink/40 text-3xl text-white/20",
              )}
            >
              <Icon name="back" className={turn} />
            </span>
          );
        const building = placeOf(way.to).building;
        const unknown = building !== null && unexplored.includes(building);
        const word = unknown ? "não explorado" : way.door ? "Abrir porta" : shortName(way.to);
        return (
          <button
            key={side}
            type="button"
            disabled={locked}
            aria-disabled={way.blocked !== null}
            aria-label={`${label}: ${way.door ? "abrir porta, " : ""}${shortName(way.to)}${unknown ? ", não explorado" : ""}`}
            onClick={() => take(way)}
            className={cn(BUTTON, cell, toneOf(way))}
          >
            <span className="flex shrink-0 items-center gap-1 text-3xl leading-none [@media(max-height:300px)]:text-2xl">
              <Icon name="back" className={turn} />
              {way.door && <Icon name="door" />}
            </span>
            <span className={cn("line-clamp-2", unknown && "text-pop-yellow")}>{word}</span>
          </button>
        );
      })}
    </section>
  );
}
