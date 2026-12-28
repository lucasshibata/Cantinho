"use client";

import { useEffect, useRef, useState } from "react";
import { burstFor } from "./art";
import { PLANET, spotOf, type Position } from "./board";
import type { Burst } from "./board-view";
import { STEP_MS } from "./constants";
import type { HostView, MoveOption, SeatInfo } from "./types";

/** Squares walked by a move (a launch is one hop). */
export const stepsOf = (move: MoveOption): number => (move.from === PLANET ? 1 : move.to - move.from);

/** Ships as they should be drawn `step` squares into the move; captured ones wait for the landing. */
export function shipsAt(
  seats: readonly SeatInfo[],
  playerId: string,
  move: MoveOption,
  step: number,
  landed: boolean,
): SeatInfo[] {
  const walked = step <= 0 ? move.from : move.from === PLANET ? move.to : Math.min(move.to, move.from + step);
  return seats.map((seat) => ({
    ...seat,
    ships: seat.ships.map((progress, ship) => {
      if (seat.playerId === playerId && ship === move.ship) return walked;
      const captured = move.captured.find((c) => c.playerId === seat.playerId && c.ship === ship);
      return captured && !landed ? captured.from : progress;
    }),
  }));
}

export interface Flight {
  seats: SeatInfo[];
  moving: { position: Position; ship: number } | null;
  burst: Burst | null;
  /** Squares walked so far. */
  step: number;
  /** The last outcome is fully on the board: texts and sounds of the result wait for it. */
  landed: boolean;
}

/**
 * The server moves the ship at once; the screens walk it square by square. Opening the page in the
 * middle shows the board as it is.
 */
export function useFlight(view: HostView): Flight {
  const { outcome } = view;
  const seq = outcome?.seq ?? 0;
  const [anim, setAnim] = useState({ seq, step: 0, landed: true });
  const done = useRef(seq);
  const total = outcome?.move ? stepsOf(outcome.move) : 0;

  useEffect(() => {
    if (done.current === seq) return;
    const timers = Array.from({ length: total }, (_, i) =>
      setTimeout(() => setAnim({ seq, step: i + 1, landed: false }), i * STEP_MS),
    );
    timers.push(
      setTimeout(() => {
        done.current = seq;
        setAnim({ seq, step: total, landed: true });
      }, total * STEP_MS),
    );
    return () => timers.forEach(clearTimeout);
  }, [seq, total]);

  const current = anim.seq === seq ? anim : { seq, step: 0, landed: false };
  const move = outcome?.move;
  const seats = view.seats.filter((s) => !s.removed);
  const position = seats.find((s) => s.playerId === outcome?.playerId)?.position;
  if (!outcome || !move || current.landed) {
    const src = outcome && view.phase === "show" && current.landed ? burstFor(outcome) : null;
    const burst = src && move && position !== undefined ? { key: seq, src, ...spotOf(position, move.to, move.ship) } : null;
    return { seats, moving: null, burst, step: current.step, landed: current.landed };
  }
  return {
    seats: shipsAt(seats, outcome.playerId, move, current.step, false),
    moving: position === undefined ? null : { position, ship: move.ship },
    burst: null,
    step: current.step,
    landed: false,
  };
}
