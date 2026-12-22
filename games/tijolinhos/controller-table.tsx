"use client";

import { Icon, cn } from "@party-games/ui";
import type { MouseEvent } from "react";
import { canDropOn, canPickTile, splitOf, type DropTarget } from "./controller-select";
import type { MarkLook } from "./marks";
import { TileView, tileLabel } from "./tile-view";
import type { MeldView, PlayerView } from "./types";

/** Everything the tile cells and drop targets need from the controller. */
export interface BoardCtx {
  view: PlayerView;
  /** Tiles that move together on the next drop. */
  selected: readonly string[];
  /** What the other players changed, in the color of each one. */
  marks: ReadonlyMap<string, MarkLook>;
  /** A tap on a tile that can join (or leave) the selection. */
  onPick(tileId: string): void;
  /** A tap on a destination (meld, "Novo conjunto", rack) while something is selected. */
  onTarget(target: DropTarget): void;
}

/**
 * A blue line in the gap beside a tile. Absolute, so showing it never moves a tile, and only a
 * drawing: the tap is taken by the tile next to it (`DropCell`).
 */
function GapLine({ side, cut = false }: { side: "left" | "right"; cut?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute -inset-y-0.5 z-10 w-[3px] rounded-full", cut ? "bg-amber-300" : "tj-gap-line bg-sky-400")}
      style={{ [side]: "calc(var(--tile) * var(--tj-gap) / -2 - 1.5px)" }}
    />
  );
}

/**
 * A tile on the table or rack. Moving is only "tap the tiles, then tap the destination": dragging a
 * finger over the tiles always scrolls (no `touch-action: none` here). Everything happens on the
 * `click` itself and the click stops here, so what shows up after it can never receive the same tap.
 *
 * `drop`: the tile sits in a meld that is a target; tapping its left or right half drops there.
 */
export function TileCell({
  tileId,
  ctx,
  drop,
}: {
  tileId: string;
  ctx: BoardCtx;
  drop?: { meldId: string; index: number };
}) {
  const { view } = ctx;
  const selected = ctx.selected.includes(tileId);
  const mine = view.myTurn ? view.turn : null;
  const tile = (
    <TileView
      tileId={tileId}
      size="1em"
      selected={selected}
      placed={mine?.placedTileIds.includes(tileId) ?? false}
      moved={mine?.movedTileIds.includes(tileId) ?? false}
      mark={ctx.marks.get(tileId)}
      fresh={view.newTileIds.includes(tileId)}
    />
  );
  if (!drop && !canPickTile(view, tileId, ctx.selected)) {
    return <div style={{ fontSize: "var(--tile)" }}>{tile}</div>;
  }
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!drop) return ctx.onPick(tileId);
    const box = e.currentTarget.getBoundingClientRect();
    // detail 0 = keyboard: no position, goes before the tile.
    const after = e.detail > 0 && e.clientX > box.left + box.width / 2;
    ctx.onTarget({ kind: "meld", meldId: drop.meldId, index: drop.index + (after ? 1 : 0) });
  };
  return (
    <button
      type="button"
      aria-label={drop ? `Pôr ao lado de ${tileLabel(tileId)}` : tileLabel(tileId)}
      aria-pressed={drop ? undefined : selected}
      onClick={onClick}
      className="block cursor-pointer touch-manipulation rounded-[0.14em]"
      style={{ fontSize: "var(--tile)" }}
    >
      {tile}
    </button>
  );
}

function meldRing(meld: MeldView, view: PlayerView, active: boolean): string {
  if (!meld.valid) return "ring-rose-500 bg-rose-950/50";
  if (active) return "ring-sky-400 bg-sky-950/50";
  if (view.myTurn && view.turn?.tableValid) return "ring-emerald-400 bg-emerald-950/40";
  return "ring-white/25 bg-black/25";
}

function MeldBox({ meld, ctx }: { meld: MeldView; ctx: BoardCtx }) {
  const { view, selected } = ctx;
  const active = canDropOn(view, selected, { kind: "meld", meldId: meld.id });
  const split = splitOf(view, selected);
  const cutAt = split?.meldId === meld.id ? split.index : null;
  return (
    <div className="flex max-w-full flex-col gap-0.5">
      <div
        onClick={active ? () => ctx.onTarget({ kind: "meld", meldId: meld.id }) : undefined}
        className={cn("flex flex-wrap items-center gap-y-1.5 rounded-lg p-1.5 ring-2", meldRing(meld, view, active))}
        style={{ columnGap: "calc(var(--tile) * var(--tj-gap))" }}
      >
        {meld.tiles.map((id, i) => (
          <div key={id} className="relative">
            {active && <GapLine side="left" />}
            {cutAt === i && <GapLine side="left" cut />}
            <TileCell tileId={id} ctx={ctx} drop={active ? { meldId: meld.id, index: i } : undefined} />
            {active && i === meld.tiles.length - 1 && <GapLine side="right" />}
          </div>
        ))}
      </div>
      {!meld.valid && meld.reason && (
        <p className="max-w-[16rem] text-[0.7rem] font-bold leading-tight text-rose-300">{meld.reason}</p>
      )}
    </div>
  );
}

function NewMeldTarget({ ctx }: { ctx: BoardCtx }) {
  if (!canDropOn(ctx.view, ctx.selected, { kind: "new" })) return null;
  return (
    <button
      type="button"
      onClick={() => ctx.onTarget({ kind: "new" })}
      className="flex shrink-0 touch-manipulation flex-col items-center justify-center rounded-lg bg-sky-950/60 px-3 text-xs font-black uppercase text-sky-200 ring-2 ring-sky-400 active:bg-sky-700"
      style={{ minWidth: "calc(var(--tile) * 2.4)", height: "calc(var(--tile) * 1.36 + 0.75rem)" }}
    >
      <Icon name="layers" className="text-base" />
      Novo conjunto
    </button>
  );
}

/** The draft table: every other meld is a target; "Novo conjunto" shows up while something is selected. */
export function TableArea({ ctx, className }: { ctx: BoardCtx; className?: string }) {
  const { view } = ctx;
  return (
    <section className={cn("flex flex-wrap content-start items-start gap-2 p-1", className)} aria-label="Mesa">
      {view.table.length === 0 && ctx.selected.length === 0 && (
        <p className="m-auto text-sm font-bold text-white/80">A mesa está vazia.</p>
      )}
      {view.table.map((meld) => (
        <MeldBox key={meld.id} meld={meld} ctx={ctx} />
      ))}
      <NewMeldTarget ctx={ctx} />
    </section>
  );
}
