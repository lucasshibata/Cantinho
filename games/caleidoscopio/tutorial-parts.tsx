"use client";

import { Actor, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { BoardView } from "./board-view";
import { FLOOR_PENALTIES } from "./constants";
import { MarkerView, PIECE_ART, ShardsView, StoneView } from "./stone-view";
import type { Board, Color } from "./types";

/*
 * Pieces of the tutorial scenes, built on the game's own board and stone views. Sizes are in cqw
 * of the screen they are in (the TV stage or a `Phone`); the geometry below tells where each slot
 * of a `BoardView` is, so stones can fly onto it.
 */

export const cqw = (n: number) => `${n}cqw`;

/** A screen: its height in its own cqw. */
export const STAGE_H = 56.25;
/** The screen of a lying down `Phone` that is `PHONE_W` wide (frame: 19 / 9.5 minus the border). */
export const PHONE_W = 84;
export const PHONE_H = (100 * (PHONE_W / 2 - 1.4)) / (PHONE_W - 1.4);

export interface Spot {
  /** % of the screen width / height. */
  x: number;
  y: number;
}

/** Where a `BoardView` with stones of `s` cqw, drawn at (left, top) cqw, has its slots. */
export function boardSpots(s: number, left: number, top: number, screenH: number) {
  const at = (x: number, y: number): Spot => ({ x: left + x * s, y: ((top + y * s) / screenH) * 100 });
  const rowY = (row: number) => row * 1.24 + 0.56;
  return {
    /** Slot `k` of pattern line `row`, counting from the right. */
    line: (row: number, k: number) => at(5.04 - k * 1.12, rowY(row)),
    wall: (row: number, col: number) => at(6.4 + col * 1.12, rowY(row)),
    floor: (i: number) => at(0.56 + i * 1.12, 6.76),
  };
}

export function makeBoard(opts: {
  lines?: Partial<Record<number, readonly [Color, number]>>;
  wall?: readonly (readonly [number, number])[];
}): Board {
  return {
    lines: Array.from({ length: 5 }, (_, r) => {
      const line = opts.lines?.[r];
      return line ? { color: line[0], count: line[1] } : { color: null, count: 0 };
    }),
    wall: Array.from({ length: 5 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => (opts.wall ?? []).some(([y, x]) => y === r && x === c)),
    ),
    floor: [],
    score: 0,
  };
}

/** The real player board, pinned at (left, top) cqw. */
export function TBoard({ board, s, left, top, score }: { board: Board; s: number; left: number; top: number; score?: number }) {
  return (
    <div className="absolute" style={{ left: cqw(left), top: cqw(top) }}>
      <BoardView board={board} stone={cqw(s)} hideScore={score === undefined} scoreOverride={score} />
    </div>
  );
}

/** A stone that travels: keep it mounted and change `spot`. */
export function Fly({
  color,
  spot,
  s,
  show = true,
  dim,
  highlight,
  delay = 0,
  ms = 700,
  z = 4,
}: {
  color: Color | "marker";
  spot: Spot;
  s: number;
  show?: boolean;
  dim?: boolean;
  highlight?: boolean;
  delay?: number;
  ms?: number;
  z?: number;
}) {
  return (
    <Actor x={spot.x} y={spot.y} show={show} delay={delay} ms={ms} z={z}>
      {color === "marker" ? (
        <MarkerView size={cqw(s)} dim={dim} />
      ) : (
        <StoneView color={color} size={cqw(s)} dim={dim} highlight={highlight} />
      )}
    </Actor>
  );
}

/** A furnace plate (its stones are `Fly`s drawn on top). */
export function Furnace({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <Actor x={x} y={y}>
      <img src={PIECE_ART.furnace} alt="" style={{ width: cqw(size), height: cqw(size) }} />
    </Actor>
  );
}

/** A flat tray with a title, like the "meio" of the TV. */
export function Tray({ x, y, w, h, title, tone = "dark" }: { x: number; y: number; w: number; h: number; title: string; tone?: "dark" | "green" }) {
  return (
    <Actor x={x} y={y}>
      <div
        className={cn(
          "flex justify-center rounded-[1.5cqw] ring-[0.3cqw] ring-white/30",
          tone === "green" ? "bg-emerald-900" : "bg-ink",
        )}
        style={{ width: cqw(w), height: cqw(h) }}
      >
        <span className="mt-[0.6cqw] text-[1.4em] font-black leading-none">{title}</span>
      </div>
    </Actor>
  );
}

/** The floor row ("cacos") on its own, for the scene about the marker. */
export function FloorStrip({ left, top, s }: { left: number; top: number; s: number }) {
  return (
    <div className="absolute flex" style={{ left: cqw(left), top: cqw(top), gap: cqw(s * 0.12) }}>
      {FLOOR_PENALTIES.map((penalty, i) => (
        <span key={i} className="flex flex-col items-center gap-[0.4cqw]" style={{ width: cqw(s) }}>
          <ShardsView size={cqw(s)} />
          <span className="text-[1.3em] font-black leading-none text-rose-200">{penalty}</span>
        </span>
      ))}
    </div>
  );
}

/** A colored frame around a group of slots, from `a` to `b` (stone centers), drawn over the board. */
export function Frame({
  a,
  b,
  s,
  screenH,
  show,
  tone = "yellow",
  children,
}: {
  a: Spot;
  b: Spot;
  s: number;
  screenH: number;
  show: boolean;
  tone?: "yellow" | "bad" | "good";
  children?: ReactNode;
}) {
  const width = Math.abs(b.x - a.x) + s * 1.2;
  const height = (Math.abs(b.y - a.y) / 100) * screenH + s * 1.2;
  return (
    <Actor x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} show={show} ease="pop" z={6}>
      <div
        className={cn(
          "grid place-items-center rounded-[1cqw] border-[0.5cqw]",
          tone === "yellow" && "border-amber-300",
          tone === "bad" && "border-rose-500 bg-rose-600/20",
          tone === "good" && "border-emerald-400",
        )}
        style={{ width: cqw(width), height: cqw(height) }}
      >
        {children}
      </div>
    </Actor>
  );
}
