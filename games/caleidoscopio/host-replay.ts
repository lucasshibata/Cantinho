import { useEffect, useRef, useState } from "react";
import type { BoardFlash } from "./board-view";
import type { Board, HostView, SeatView, TilingLine } from "./types";

/**
 * Tiling replay for the TV. The view already carries the finished boards (walls laid, lines
 * emptied), so the replay rebuilds the "before" state: placements not revealed yet are taken off
 * the wall and their full pattern line is put back. The floor is not rebuilt (its content is
 * gone); its penalty is applied to the score at the end.
 */

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Current replay step (0 = nothing revealed). Only counts while the phase is `tiling`. */
export function useTilingStep(view: HostView): number {
  const roundKey = view.phase === "tiling" ? (view.lastTiling?.round ?? null) : null;
  const nextRef = useRef(view.nextInMs);
  nextRef.current = view.nextInMs;
  const maxPlacements = Math.max(0, ...(view.lastTiling?.lines.map((l) => l.placements.length) ?? [0]));
  const [state, setState] = useState<{ key: number; step: number } | null>(null);

  useEffect(() => {
    if (roundKey === null) return;
    const total = nextRef.current ?? 5000;
    const stepMs = Math.min(800, Math.max(250, (total * 0.65) / (maxPlacements + 1)));
    const quick = reducedMotion();
    const id = setInterval(
      () =>
        setState((prev) => ({
          key: roundKey,
          step: quick ? 999 : (prev && prev.key === roundKey ? prev.step : 0) + 1,
        })),
      quick ? 50 : stepMs,
    );
    return () => clearInterval(id);
  }, [roundKey, maxPlacements]);

  if (roundKey === null) return 0;
  return state && state.key === roundKey ? state.step : 0;
}

export interface SeatDisplay {
  board: Board;
  score: number;
  flash: BoardFlash | null;
  /** The floor penalty was already applied in `score` (show it). */
  penaltyApplied: boolean;
  floorPenalty: number;
}

export function replaySeat(
  seat: SeatView,
  line: TilingLine | undefined,
  tiling: boolean,
  step: number,
): SeatDisplay {
  if (!tiling || !line || seat.removed) {
    return { board: seat.board, score: seat.board.score, flash: null, penaltyApplied: false, floorPenalty: 0 };
  }
  const n = line.placements.length;
  const revealed = Math.min(step, n);
  const wall = seat.board.wall.map((row) => [...row]);
  const lines = seat.board.lines.map((l) => ({ ...l }));
  let score = line.scoreBefore;
  line.placements.forEach((p, k) => {
    if (k < revealed) {
      score += p.points;
      return;
    }
    const row = wall[p.row];
    if (row) row[p.col] = false;
    lines[p.row] = { color: p.color, count: p.row + 1 };
  });
  const penaltyApplied = step > n;
  const last = revealed > 0 && !penaltyApplied ? line.placements[revealed - 1] : undefined;
  return {
    board: { ...seat.board, wall, lines },
    score: penaltyApplied ? line.scoreAfter : score,
    flash: last ? { row: last.row, col: last.col, points: last.points } : null,
    penaltyApplied,
    floorPenalty: line.floorPenalty,
  };
}
