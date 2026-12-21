"use client";

import { cn } from "@party-games/ui";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { fitTileSize } from "./host-layout";
import { TileView } from "./tile-view";
import type { HostView } from "./types";

/** The table felt: melds in rows that shrink (`--tile`) as the table fills. No scrolling. */
export function TableView({ view }: { view: HostView }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shapes = useMemo(
    () => view.table.map((m) => ({ tiles: m.tiles.length, invalid: !m.valid })),
    [view.table],
  );
  // Padding of the felt (1rem each side) is outside the measured box.
  const tile = fitTileSize(shapes, box.w, box.h);
  const placed = new Set(view.turn?.placedTileIds ?? []);
  const moved = new Set(view.turn?.movedTileIds ?? []);
  const live = view.phase === "playing" && view.turn !== null;
  const allValid = live && view.turn?.tableValid === true && view.table.length > 0;

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 rounded-3xl p-4 ring-4",
        allValid ? "ring-emerald-400" : "ring-white/15",
      )}
      style={{ background: "#1f5a3a" }}
    >
      <div
        ref={ref}
        className="flex min-h-0 flex-1 flex-wrap content-center items-start justify-center overflow-hidden"
        style={{ "--tile": `${tile}px`, gap: `${tile * 0.45}px` } as CSSProperties}
      >
        {view.table.length === 0 && (
          <p className="self-center text-3xl font-bold text-white/70">A mesa está vazia</p>
        )}
        {view.table.map((meld) => (
          <div key={meld.id} className="flex flex-col items-center" style={{ fontSize: tile }}>
            <div
              className={cn(
                "flex items-center rounded-[0.2em] ring-[0.06em]",
                meld.valid
                  ? meld.isNew && live
                    ? "bg-black/25 ring-white/40"
                    : "bg-black/20 ring-transparent"
                  : "bg-red-900/40 ring-red-500",
              )}
              style={{ gap: "0.05em", padding: "0.2em", minWidth: meld.valid ? undefined : "5em", justifyContent: "center" }}
            >
              {meld.tiles.map((id) => (
                <TileView key={id} tileId={id} placed={placed.has(id)} moved={moved.has(id)} />
              ))}
            </div>
            {!meld.valid && meld.reason && (
              <p
                className="line-clamp-3 text-center font-bold leading-tight text-red-200"
                style={{ fontSize: "0.24em", marginTop: "0.12em", maxWidth: "max(5em, 100%)", width: "100%" }}
              >
                {meld.reason}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
