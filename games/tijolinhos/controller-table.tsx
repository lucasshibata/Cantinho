"use client";

import { Icon, cn } from "@party-games/ui";
import { Fragment } from "react";
import { canDropOn, canPickTile, dropAttr, type DropTarget } from "./controller-select";
import { TileView } from "./tile-view";
import type { MeldView, PlayerView } from "./types";
import type { TileHandlers } from "./use-drag";

/** Everything the tile cells and slots need from the controller. */
export interface BoardCtx {
  view: PlayerView;
  selectedId: string | null;
  /** The `data-drop` value under the finger while dragging. */
  hover: string | null;
  draggingId: string | null;
  bind(tileId: string): TileHandlers;
  /** A tap on a destination (slot, meld, "Novo conjunto", rack). */
  onTarget(target: DropTarget): void;
}

/** A tile on the table or rack. `drop` makes it a "insert before me" target. */
export function TileCell({ tileId, ctx, drop, fresh = false }: { tileId: string; ctx: BoardCtx; drop?: DropTarget; fresh?: boolean }) {
  const { view } = ctx;
  const pickable = canPickTile(view, tileId);
  const turn = view.turn;
  return (
    <div
      data-drop={drop ? dropAttr(drop) : undefined}
      {...(pickable ? ctx.bind(tileId) : {})}
      onClick={pickable ? ctx.bind(tileId).onClick : undefined}
      className={cn("rounded-[0.14em]", pickable && "cursor-pointer")}
      // The only place with touch-action: none (a tile follows the finger; containers still scroll).
      style={{ fontSize: "var(--tile)", touchAction: pickable ? "none" : undefined }}
    >
      <TileView
        tileId={tileId}
        size="1em"
        selected={ctx.selectedId === tileId}
        placed={turn?.placedTileIds.includes(tileId) ?? false}
        moved={turn?.movedTileIds.includes(tileId) ?? false}
        fresh={fresh}
        dim={ctx.draggingId === tileId}
      />
    </div>
  );
}

/** The gap before tile `index` (or the end): tappable while a tile is selected. */
function Slot({ meld, index, ctx, active, end }: { meld: MeldView; index?: number; ctx: BoardCtx; active: boolean; end: boolean }) {
  const target: DropTarget = { kind: "meld", meldId: meld.id, ...(index === undefined ? {} : { index }) };
  const attr = dropAttr(target);
  const hovered = ctx.hover === attr;
  if (!active) return <span aria-hidden className="shrink-0" style={{ width: "calc(var(--tile) * 0.08)" }} />;
  return (
    <button
      type="button"
      data-drop={attr}
      aria-label={end ? "Pôr no fim do conjunto" : "Pôr aqui"}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onTarget(target);
      }}
      className={cn(
        "shrink-0 touch-manipulation rounded-md border-2 border-dashed border-amber-300/80",
        hovered ? "bg-amber-300/70" : "bg-amber-300/15",
      )}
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
  const appendAttr = dropAttr({ kind: "meld", meldId: meld.id });
  return (
    <div className="flex max-w-full flex-col gap-0.5">
      <div
        data-drop={appendAttr}
        onClick={active ? () => ctx.onTarget({ kind: "meld", meldId: meld.id }) : undefined}
        className={cn(
          "flex flex-wrap items-center gap-y-1 rounded-lg p-1 ring-2",
          meldRing(meld, view),
          ctx.hover === appendAttr && "ring-amber-300",
        )}
      >
        {meld.tiles.map((id, i) => (
          <Fragment key={id}>
            <Slot meld={meld} index={i} ctx={ctx} active={active} end={false} />
            <TileCell
              tileId={id}
              ctx={ctx}
              drop={{ kind: "meld", meldId: meld.id, index: i }}
              fresh={view.newTileIds.includes(id)}
            />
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
      data-drop="new"
      onClick={() => ctx.onTarget({ kind: "new" })}
      className={cn(
        "flex shrink-0 touch-manipulation flex-col items-center justify-center rounded-lg border-2 border-dashed border-amber-300 px-3 text-xs font-black uppercase text-amber-200",
        ctx.hover === "new" ? "bg-amber-300/40" : "bg-amber-300/10",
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
