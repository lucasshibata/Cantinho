"use client";

import { Icon, cn } from "@party-games/ui";
import { Fragment } from "react";
import { canDropOn, canPickTile, type DropTarget } from "./controller-select";
import { TileView, tileLabel } from "./tile-view";
import type { MeldView, PlayerView } from "./types";

/** Everything the tile cells and slots need from the controller. */
export interface BoardCtx {
  view: PlayerView;
  selectedId: string | null;
  /** A tap on a tile I can pick (selects it, or unselects it when it already is). */
  onPick(tileId: string): void;
  /** A tap on a destination (slot, meld, "Novo conjunto", rack) while a tile is selected. */
  onTarget(target: DropTarget): void;
}

/**
 * A tile on the table or rack. Moving is only "tap the tile, then tap the destination": dragging a
 * finger over the tiles always scrolls (no `touch-action: none` here). The selection happens on the
 * `click` itself and the click stops here, so the slots that show up after it (and shift the layout)
 * can never receive this same tap.
 */
export function TileCell({ tileId, ctx, fresh = false }: { tileId: string; ctx: BoardCtx; fresh?: boolean }) {
  const { view } = ctx;
  const pickable = canPickTile(view, tileId);
  const turn = view.turn;
  const selected = ctx.selectedId === tileId;
  const tile = (
    <TileView
      tileId={tileId}
      size="1em"
      selected={selected}
      placed={turn?.placedTileIds.includes(tileId) ?? false}
      moved={turn?.movedTileIds.includes(tileId) ?? false}
      fresh={fresh}
    />
  );
  if (!pickable) {
    return (
      <div className="rounded-[0.14em]" style={{ fontSize: "var(--tile)" }}>
        {tile}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-label={tileLabel(tileId)}
      aria-pressed={selected}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onPick(tileId);
      }}
      className="block cursor-pointer touch-manipulation rounded-[0.14em]"
      style={{ fontSize: "var(--tile)" }}
    >
      {tile}
    </button>
  );
}

/** The gap before tile `index` (or the end): tappable while a tile is selected. */
function Slot({ meld, index, ctx, active, end }: { meld: MeldView; index?: number; ctx: BoardCtx; active: boolean; end: boolean }) {
  const target: DropTarget = { kind: "meld", meldId: meld.id, ...(index === undefined ? {} : { index }) };
  if (!active) return <span aria-hidden className="shrink-0" style={{ width: "calc(var(--tile) * 0.08)" }} />;
  return (
    <button
      type="button"
      aria-label={end ? "Pôr no fim do conjunto" : "Pôr aqui"}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onTarget(target);
      }}
      className="shrink-0 touch-manipulation rounded-md border-2 border-dashed border-amber-300/80 bg-amber-300/15 active:bg-amber-300/70"
      style={{ width: end ? "calc(var(--tile) * 0.8)" : "calc(var(--tile) * 0.5)", height: "calc(var(--tile) * 1.36)" }}
    />
  );
}

function meldRing(meld: MeldView, view: PlayerView): string {
  if (!meld.valid) return "ring-rose-500 bg-rose-950/50";
  if (view.myTurn && view.turn?.tableValid) return "ring-emerald-400 bg-emerald-950/40";
  return "ring-white/25 bg-black/25";
}

function MeldBox({ meld, ctx }: { meld: MeldView; ctx: BoardCtx }) {
  const { view, selectedId } = ctx;
  const active = selectedId !== null && canDropOn(view, selectedId, { kind: "meld", meldId: meld.id });
  return (
    <div className="flex max-w-full flex-col gap-0.5">
      <div
        onClick={active ? () => ctx.onTarget({ kind: "meld", meldId: meld.id }) : undefined}
        className={cn(
          "flex flex-wrap items-center gap-y-1 rounded-lg p-1 ring-2",
          meldRing(meld, view),
        )}
      >
        {meld.tiles.map((id, i) => (
          <Fragment key={id}>
            <Slot meld={meld} index={i} ctx={ctx} active={active} end={false} />
            <TileCell tileId={id} ctx={ctx} fresh={view.newTileIds.includes(id)} />
          </Fragment>
        ))}
        <Slot meld={meld} ctx={ctx} active={active} end />
      </div>
      {!meld.valid && meld.reason && (
        <p className="max-w-[16rem] text-[0.7rem] font-bold leading-tight text-rose-300">{meld.reason}</p>
      )}
    </div>
  );
}

function NewMeldTarget({ ctx }: { ctx: BoardCtx }) {
  const { view, selectedId } = ctx;
  if (selectedId === null || !canDropOn(view, selectedId, { kind: "new" })) return null;
  return (
    <button
      type="button"
      onClick={() => ctx.onTarget({ kind: "new" })}
      className={cn(
        "flex shrink-0 touch-manipulation flex-col items-center justify-center rounded-lg border-2 border-dashed border-amber-300 bg-amber-300/10 px-3 text-xs font-black uppercase text-amber-200 active:bg-amber-300/40",
      )}
      style={{ minWidth: "calc(var(--tile) * 2.4)", height: "calc(var(--tile) * 1.36 + 0.75rem)" }}
    >
      <Icon name="layers" className="text-base" />
      Novo conjunto
    </button>
  );
}

/** The draft table: every meld is a target; "Novo conjunto" shows up while a tile is selected. */
export function TableArea({ ctx, className }: { ctx: BoardCtx; className?: string }) {
  const { view } = ctx;
  return (
    <section className={cn("flex flex-wrap content-start items-start gap-2 p-1", className)} aria-label="Mesa">
      {view.table.length === 0 && ctx.selectedId === null && (
        <p className="m-auto text-sm font-bold text-white/80">A mesa está vazia.</p>
      )}
      {view.table.map((meld) => (
        <MeldBox key={meld.id} meld={meld} ctx={ctx} />
      ))}
      <NewMeldTarget ctx={ctx} />
    </section>
  );
}
