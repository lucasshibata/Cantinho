"use client";

import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, SyntheticEvent } from "react";

/** Finger travel (px) before a press becomes a drag; below it, it is a tap. */
export const DRAG_THRESHOLD_PX = 8;

export interface DragGhost {
  tileId: string;
  x: number;
  y: number;
}

interface Press {
  tileId: string;
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
}

interface Options {
  /** A short press (no drag). */
  onTap(tileId: string): void;
  /** A drag began (the controller selects the tile so the targets show up). */
  onDragStart(tileId: string): void;
  /** Released: `drop` is the `data-drop` value under the finger, or null. */
  onDrop(tileId: string, drop: string | null): void;
}

export interface TileHandlers {
  onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
  onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
  onPointerUp(e: ReactPointerEvent<HTMLElement>): void;
  onPointerCancel(e: ReactPointerEvent<HTMLElement>): void;
  onClick(e: SyntheticEvent): void;
}

function dropUnder(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y);
  return el?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
}

/**
 * Tap or drag a tile with Pointer Events. The tile element carries `touch-action: none` (the only
 * place that does); scrolling containers never do.
 */
export function useTileDrag({ onTap, onDragStart, onDrop }: Options) {
  const press = useRef<Press | null>(null);
  const [ghost, setGhost] = useState<DragGhost | null>(null);
  const [hover, setHover] = useState<string | null>(null);

  const reset = () => {
    press.current = null;
    setGhost(null);
    setHover(null);
  };

  const bind = (tileId: string): TileHandlers => ({
    onPointerDown(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { tileId, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dragging: false };
    },
    onPointerMove(e) {
      const p = press.current;
      if (!p || p.pointerId !== e.pointerId) return;
      if (!p.dragging) {
        if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < DRAG_THRESHOLD_PX) return;
        p.dragging = true;
        onDragStart(p.tileId);
      }
      setGhost({ tileId: p.tileId, x: e.clientX, y: e.clientY });
      setHover(dropUnder(e.clientX, e.clientY));
    },
    onPointerUp(e) {
      const p = press.current;
      if (!p || p.pointerId !== e.pointerId) return;
      const dragging = p.dragging;
      reset();
      if (dragging) onDrop(p.tileId, dropUnder(e.clientX, e.clientY));
      else onTap(p.tileId);
    },
    onPointerCancel: reset,
    // The tap is handled on pointer up; a click must not reach the containers' own handlers.
    onClick: (e) => e.stopPropagation(),
  });

  return { bind, ghost, hover, draggingId: ghost?.tileId ?? null };
}
