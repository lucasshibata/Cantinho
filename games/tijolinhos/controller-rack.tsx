"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { canDropOn, extendSelection, orderRack, sourceMeldId, splitOf, type SortMode } from "./controller-select";
import { TileCell, type BoardCtx } from "./controller-table";

const SORT_LABEL: Record<SortMode, string> = { color: "Cor", number: "Número" };

/** What the bar over the rack can do with the selection. */
export interface SelectionActions {
  onSelect(tileIds: string[]): void;
  /** Moves these tiles (one end of a meld) to a meld of their own. */
  onSplit(tileIds: string[]): void;
}

const PILL = "min-h-8 shrink-0 touch-manipulation rounded-full px-2.5 py-1 text-xs font-black uppercase";

function BarButton({ onClick, label, children }: { onClick: () => void; label?: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn(PILL, "bg-ink-3/90 text-white ring-1 ring-white/30")}>
      {children}
    </button>
  );
}

/** Takes the place of the sort bar (same height: nothing moves) while tiles are selected. */
function SelectionBar({ ctx, actions }: { ctx: BoardCtx; actions: SelectionActions }) {
  const { view, selected } = ctx;
  const split = splitOf(view, selected);
  const start = extendSelection(view, selected, "start");
  const end = extendSelection(view, selected, "end");
  const fromTable = sourceMeldId(view, selected) !== null;
  return (
    <div className="flex items-center gap-1 px-1 text-xs font-black uppercase tracking-wide">
      <span className="shrink-0 whitespace-nowrap text-amber-200" role="status">
        {selected.length} {selected.length === 1 ? "peça" : "peças"}
      </span>
      <span className="ml-auto flex items-center gap-1">
        {fromTable && start.length > selected.length && (
          <BarButton label="Selecionar até o começo do conjunto" onClick={() => actions.onSelect(start)}>
            ‹ Começo
          </BarButton>
        )}
        {fromTable && end.length > selected.length && (
          <BarButton label="Selecionar até o fim do conjunto" onClick={() => actions.onSelect(end)}>
            Fim ›
          </BarButton>
        )}
        {split && (
          <button type="button" onClick={() => actions.onSplit(split.tileIds)} className={cn(PILL, "bg-amber-300 text-ink")}>
            Dividir
          </button>
        )}
        <BarButton label="Limpar seleção" onClick={() => actions.onSelect([])}>
          <Icon name="close" />
        </BarButton>
      </span>
    </div>
  );
}

/** The rack: two sorts (only on this phone), a drop target to take tiles back. */
export function RackArea({
  ctx,
  actions,
  sort,
  onSort,
  className,
}: {
  ctx: BoardCtx;
  actions: SelectionActions;
  sort: SortMode;
  onSort(mode: SortMode): void;
  className?: string;
}) {
  const { view, selected } = ctx;
  const tiles = orderRack(view.rack, sort);
  const canReturn = canDropOn(view, selected, { kind: "rack" });
  return (
    <section className={cn("flex flex-col gap-1", className)} aria-label="Seu suporte">
      {selected.length > 0 ? (
        <SelectionBar ctx={ctx} actions={actions} />
      ) : (
        <div className="flex items-center gap-2 px-1 text-xs font-black uppercase tracking-wide text-white/85">
          <span>Seu suporte ({tiles.length})</span>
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
      )}
      <div
        onClick={canReturn ? () => ctx.onTarget({ kind: "rack" }) : undefined}
        className={cn(
          "tj-rack flex min-h-[calc(var(--tile)*1.36+2.05rem)] flex-wrap content-start gap-1 overflow-y-auto rounded-lg px-1 pt-1.5 pb-1",
          canReturn && "ring-2 ring-sky-400",
        )}
      >
        {tiles.map((id) => (
          <TileCell key={id} tileId={id} ctx={ctx} />
        ))}
        {canReturn && tiles.length === 0 && (
          <p className="m-auto text-xs font-bold text-sky-200">Toque para devolver</p>
        )}
      </div>
    </section>
  );
}
