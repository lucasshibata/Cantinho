"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { BoardMap, CrowdedIcon, type BoardMapProps } from "./board-map";
import { ZOOMS, focusRatio, scrollFor, stepZoom, type Focus } from "./controller-logic";
import { T } from "./controller-texts";
import { Hint } from "./controller-ui";

const ZOOM_BUTTON =
  "flex size-11 touch-manipulation items-center justify-center rounded-full bg-[#2b2350] text-2xl font-black text-white ring-2 ring-[#fff3dc] disabled:opacity-40";

interface Props extends BoardMapProps {
  /** Where the map opens. */
  focus: Focus;
  /** Index in ZOOMS. */
  initialZoom?: number;
}

/** What the red X on the clouds means; nothing when the map has none. */
export function CrowdedLegend({ clouds }: { clouds: readonly string[] }) {
  if (clouds.length === 0) return null;
  return (
    <Hint className="flex shrink-0 items-center justify-center gap-1.5">
      <CrowdedIcon className="size-5 shrink-0" />
      {T.tooClose}
    </Hint>
  );
}

/** The map with native scrolling and zoom: a tap picks, a dragging finger only scrolls. */
export function MiniMap({ focus, initialZoom = 1, ...board }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(initialZoom);
  const center = useRef(focusRatio(board.view.mapSize, focus));
  const focusKey = JSON.stringify(focus);
  const lastFocus = useRef(focusKey);
  const size = board.view.mapSize;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (lastFocus.current !== focusKey) {
      lastFocus.current = focusKey;
      center.current = focusRatio(size, JSON.parse(focusKey) as Focus);
    }
    el.scrollLeft = scrollFor(center.current.x, el.scrollWidth, el.clientWidth);
    el.scrollTop = scrollFor(center.current.y, el.scrollHeight, el.clientHeight);
  }, [zoom, focusKey, size]);

  const rememberCenter = () => {
    const el = box.current;
    if (!el) return;
    center.current = {
      x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
      y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
    };
  };

  return (
    <div className="relative shrink-0">
      <div
        ref={box}
        onScroll={rememberCenter}
        className="aspect-square max-h-[max(15rem,calc(100dvh-24rem))] w-full touch-manipulation overflow-auto rounded-2xl bg-[#2b2350] ring-2 ring-[#fff3dc]/40"
      >
        <div style={{ width: `${(ZOOMS[zoom] ?? 1) * 100}%` }}>
          <BoardMap {...board} className="h-auto w-full" />
        </div>
      </div>
      <div className="absolute right-2 bottom-2 flex gap-2">
        <button
          type="button"
          aria-label={T.zoomOut}
          className={ZOOM_BUTTON}
          disabled={zoom === 0}
          onClick={() => setZoom(stepZoom(zoom, -1))}
        >
          <span aria-hidden>−</span>
        </button>
        <button
          type="button"
          aria-label={T.zoomIn}
          className={ZOOM_BUTTON}
          disabled={zoom === ZOOMS.length - 1}
          onClick={() => setZoom(stepZoom(zoom, 1))}
        >
          <span aria-hidden>+</span>
        </button>
      </div>
    </div>
  );
}
