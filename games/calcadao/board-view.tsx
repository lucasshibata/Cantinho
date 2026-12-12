"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { FLOOR_PENALTIES, FLOOR_SLOTS } from "./constants";
import { MarkerView, StoneView } from "./stone-view";
import type { Board, Color, Target, TargetPreview } from "./types";
import { BOARD_SIZE, wallColor } from "./types";

/** Shared keyframes (render once per screen). */
export const CALCADAO_CSS = `
@keyframes cal-pop { 0% { transform: translate(-50%, 0) scale(0.6); opacity: 0 }
  20% { transform: translate(-50%, -30%) scale(1.2); opacity: 1 }
  100% { transform: translate(-50%, -110%) scale(1); opacity: 0 } }
@keyframes cal-glow { 0%,100% { opacity: 1 } 50% { opacity: 0.6 } }
.cal-pop { animation: cal-pop 1.1s ease-out forwards }
.cal-glow { animation: cal-glow 1.4s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) { .cal-pop { animation: none; opacity: 1; transform: translate(-50%, -30%) } .cal-glow { animation: none } }
`;

/** Stones that would arrive (preview of the picked move). */
export interface BoardGhost {
  target: Target;
  color: Color;
  placed: number;
  toFloor: number;
  takesMarker: boolean;
}

export interface BoardFlash {
  row: number;
  col: number;
  points: number;
}

export interface BoardViewProps {
  board: Board;
  /** Overrides the inherited `--stone` for this board (CSS length or px). */
  stone?: number | string;
  ghost?: BoardGhost | null;
  /** Per-target validity (controller, while a group is picked). */
  targets?: readonly TargetPreview[] | null;
  selectedTarget?: Target | null;
  onPickTarget?: (target: Target) => void;
  /** "+N" bubble over a wall cell (tiling replay). */
  flash?: BoardFlash | null;
  /** Score shown instead of `board.score` (tiling replay). */
  scoreOverride?: number;
  hideScore?: boolean;
  className?: string;
}

const GAP = "calc(var(--stone) * 0.12)";
const ROW_GAP = "calc(var(--stone) * 0.3)";

function targetState(
  targets: readonly TargetPreview[] | null | undefined,
  target: Target,
): "none" | "valid" | "invalid" {
  if (!targets) return "none";
  const t = targets.find((x) => x.target === target);
  if (!t) return "none";
  return t.valid ? "valid" : "invalid";
}

function PatternRow({
  row,
  board,
  ghost,
}: {
  row: number;
  board: Board;
  ghost: BoardGhost | null | undefined;
}) {
  const line = board.lines[row];
  const capacity = row + 1;
  const count = line?.count ?? 0;
  const ghostHere = ghost && ghost.target === row ? ghost : null;
  const slots: ReactNode[] = [];
  for (let i = 0; i < capacity; i++) {
    // Lines fill from the right (next to the wall).
    const fromRight = capacity - 1 - i;
    if (line && line.color && fromRight < count) {
      slots.push(<StoneView key={i} color={line.color} />);
    } else if (ghostHere && fromRight < count + ghostHere.placed) {
      slots.push(<StoneView key={i} color={ghostHere.color} ghost highlight />);
    } else {
      slots.push(<StoneView key={i} color={null} />);
    }
  }
  return (
    <span
      className="flex items-center justify-end"
      style={{ gap: GAP, width: `calc(var(--stone) * ${BOARD_SIZE} + ${GAP} * ${BOARD_SIZE - 1})` }}
    >
      {slots}
    </span>
  );
}

function FloorRow({ board, ghost }: { board: Board; ghost: BoardGhost | null | undefined }) {
  const items: ReactNode[] = [];
  board.floor.slice(0, FLOOR_SLOTS).forEach((item, i) => {
    items.push(item === "marker" ? <MarkerView key={i} /> : <StoneView key={i} color={item} />);
  });
  if (ghost) {
    const extra: ReactNode[] = [];
    if (ghost.takesMarker) extra.push(<MarkerView key="gm" ghost />);
    for (let i = 0; i < ghost.toFloor; i++) {
      extra.push(<StoneView key={`g${i}`} color={ghost.color} ghost highlight />);
    }
    for (const node of extra) if (items.length < FLOOR_SLOTS) items.push(node);
  }
  while (items.length < FLOOR_SLOTS) items.push(<StoneView key={`e${items.length}`} color={null} />);
  return (
    <span className="flex" style={{ gap: GAP }}>
      {items.map((node, i) => (
        <span key={i} className="flex flex-col items-center" style={{ width: "var(--stone)" }}>
          {node}
          <span
            className="font-black leading-none tabular-nums text-rose-200"
            style={{ fontSize: "calc(var(--stone) * 0.38)", marginTop: "calc(var(--stone) * 0.06)" }}
          >
            {FLOOR_PENALTIES[i]}
          </span>
        </span>
      ))}
    </span>
  );
}

/** One player's board: pattern lines, wall, floor and score. Shared by the TV and the phone. */
export function BoardView({
  board,
  stone,
  ghost,
  targets,
  selectedTarget,
  onPickTarget,
  flash,
  scoreOverride,
  hideScore = false,
  className,
}: BoardViewProps) {
  const style: CSSProperties = { gap: GAP };
  if (stone !== undefined) {
    (style as Record<string, string>)["--stone"] = typeof stone === "number" ? `${stone}px` : stone;
  }

  const wrapTarget = (target: Target, label: string, children: ReactNode) => {
    const pad: CSSProperties = { padding: "calc(var(--stone) * 0.06)" };
    if (!onPickTarget) {
      return (
        <span className="rounded-lg" style={pad}>
          {children}
        </span>
      );
    }
    const state = targetState(targets, target);
    const selected = selectedTarget === target;
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        onClick={() => onPickTarget(target)}
        className={cn(
          "flex touch-manipulation cursor-pointer items-center rounded-lg transition-colors",
          state === "valid" && !selected && "bg-amber-300/25 ring-2 ring-amber-300 cal-glow",
          state === "invalid" && "opacity-40",
          selected && "bg-amber-300/40 ring-4 ring-amber-300",
        )}
        style={{ ...pad, minHeight: "max(var(--stone), 2.25rem)" }}
      >
        {children}
      </button>
    );
  };

  return (
    <div className={cn("inline-flex flex-col", className)} style={style}>
      <div className="flex flex-col" style={{ gap: GAP }}>
        {Array.from({ length: BOARD_SIZE }, (_, r) => (
          <div key={r} className="flex items-center" style={{ gap: ROW_GAP }}>
            {wrapTarget(r, `Fileira ${r + 1}`, <PatternRow row={r} board={board} ghost={ghost} />)}
            <span className="flex" style={{ gap: GAP }}>
              {Array.from({ length: BOARD_SIZE }, (_, c) => {
                const filled = board.wall[r]?.[c] === true;
                const guide = wallColor(r, c);
                return (
                  <span
                    key={c}
                    className="relative flex"
                    style={{ width: "var(--stone)", height: "var(--stone)" }}
                  >
                    {filled ? <StoneView color={guide} /> : <StoneView color={guide} faint />}
                    {flash && flash.row === r && flash.col === c && (
                      <span
                        className="cal-pop pointer-events-none absolute left-1/2 top-0 z-10 whitespace-nowrap rounded-full bg-amber-300 px-[0.35em] font-black text-ink"
                        style={{ fontSize: "calc(var(--stone) * 0.5)" }}
                      >
                        +{flash.points}
                      </span>
                    )}
                  </span>
                );
              })}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-start justify-between" style={{ gap: ROW_GAP }}>
        {wrapTarget("floor", "Entulho", <FloorRow board={board} ghost={ghost} />)}
        {!hideScore && (
          <span
            className="flex flex-col items-end leading-none"
            style={{ fontSize: "calc(var(--stone) * 0.4)" }}
          >
            <span className="font-bold uppercase text-white/85">Pontos</span>
            <span
              className="font-black tabular-nums text-amber-300"
              style={{ fontSize: "calc(var(--stone) * 0.95)" }}
            >
              {scoreOverride ?? board.score}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
