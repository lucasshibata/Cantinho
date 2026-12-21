"use client";

import { cn } from "@party-games/ui";
import { canDropOn, orderRack, type SortMode } from "./controller-select";
import { TileCell, type BoardCtx } from "./controller-table";

const SORT_LABEL: Record<SortMode, string> = { color: "Cor", number: "Número" };

/** The rack: two sorts (only on this phone), a drop target to take tiles back. */
export function RackArea({
  ctx,
  sort,
  onSort,
  className,
}: {
  ctx: BoardCtx;
  sort: SortMode;
  onSort(mode: SortMode): void;
  className?: string;
}) {
  const { view, selectedId } = ctx;
  const ordered = orderRack(view.rack, sort);
  const canReturn = selectedId !== null && canDropOn(view, selectedId, { kind: "rack" });
  return (
    <section className={cn("flex flex-col gap-1", className)} aria-label="Seu suporte">
      <div className="flex items-center gap-2 px-1 text-xs font-black uppercase tracking-wide text-white/85">
        <span>Seu suporte ({ordered.length})</span>
        <span className="ml-auto flex items-center gap-1">
          {(["color", "number"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={sort === mode}
              onClick={() => onSort(mode)}
              className={cn(
                "min-h-8 touch-manipulation rounded-full px-3 py-1 text-xs font-black uppercase ring-1 ring-white/30",
                sort === mode ? "bg-amber-300 text-ink" : "bg-ink-3/90 text-white",
              )}
            >
              {SORT_LABEL[mode]}
            </button>
          ))}
        </span>
      </div>
      <div
        data-drop="rack"
        onClick={canReturn ? () => ctx.onTarget({ kind: "rack" }) : undefined}
        className={cn(
          "flex min-h-[calc(var(--tile)*1.36+0.75rem)] flex-wrap content-start gap-1 overflow-y-auto rounded-lg bg-black/30 p-1.5 ring-2",
          canReturn ? "ring-amber-300" : "ring-white/15",
          ctx.hover === "rack" && "bg-amber-300/30",
        )}
      >
        {ordered.map((id) => (
          <TileCell key={id} tileId={id} ctx={ctx} fresh={view.newTileIds.includes(id)} />
        ))}
        {canReturn && ordered.length === 0 && (
          <p className="m-auto text-xs font-bold text-amber-200">Toque para devolver a peça</p>
        )}
      </div>
    </section>
  );
}
