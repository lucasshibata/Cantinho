import { useEffect, useState } from "react";
import type { HostView } from "./types";

/*
 * What moves on the TV. Everything is worked out from differences between views, only for looks:
 * whoever opens the TV in the middle of a hand sees the still state.
 */

export const DEAL_STEP_MS = 80;
export const FLIP_STEP_MS = 160;
export const REVEAL_STEP_MS = 600;
const SWEEP_MS = 800;

/** What was already there when the TV opened: it is never animated. */
export function useFirstSeen(
  view: HostView,
): (what: "deal" | "board" | "result", index?: number) => boolean {
  const [first] = useState(() => ({
    handNo: view.handNo,
    board: view.board.length,
    phase: view.phase,
  }));
  return (what, index = 0) => {
    if (view.handNo !== first.handNo) return false;
    if (what === "board") return index < first.board;
    if (what === "result") return first.phase === "result";
    return true;
  };
}

/** True once `ms` went by since `key` appeared (at once when `skip`). */
export function useAfter(ms: number, key: string, skip: boolean): boolean {
  const [done, setDone] = useState<string | null>(skip ? key : null);
  useEffect(() => {
    if (skip) return;
    const timer = setTimeout(() => setDone(key), ms);
    return () => clearTimeout(timer);
  }, [ms, key, skip]);
  return skip || done === key;
}

export interface Sweep {
  id: string;
  seat: number;
  amount: number;
}

/** Bets that just left the front of the players on their way to the pot (the street closed). */
export function sweptBets(
  before: ReadonlyMap<number, number>,
  seats: HostView["seats"],
): { seat: number; amount: number }[] {
  return seats.flatMap((s) => {
    const amount = before.get(s.seat) ?? 0;
    return amount > 0 && s.bet === 0 ? [{ seat: s.seat, amount }] : [];
  });
}

export function useSweeps(view: HostView): Sweep[] {
  const signature = `${view.handNo}:${view.seats.map((s) => `${s.seat}=${s.bet}`).join(",")}`;
  const [state, setState] = useState(() => ({
    signature,
    count: 0,
    bets: new Map(view.seats.map((s) => [s.seat, s.bet])),
    sweeps: [] as Sweep[],
  }));
  // Derived state, adjusted while rendering so the chips never vanish for a frame.
  if (state.signature !== signature) {
    const gone = sweptBets(state.bets, view.seats);
    const count = state.count + 1;
    setState({
      signature,
      count,
      bets: new Map(view.seats.map((s) => [s.seat, s.bet])),
      sweeps:
        gone.length > 0 ? gone.map((g) => ({ ...g, id: `${count}-${g.seat}` })) : state.sweeps,
    });
  }
  const lastId = state.sweeps[0]?.id ?? null;
  useEffect(() => {
    if (lastId === null) return;
    const timer = setTimeout(() => setState((s) => ({ ...s, sweeps: [] })), SWEEP_MS);
    return () => clearTimeout(timer);
  }, [lastId]);
  return state.sweeps;
}

/** Keyframes of the table. `--dx`/`--dy` are the offset to the other end of the flight. */
export const HOST_CSS = `
@keyframes pk-deal { from { transform: translate(var(--dx), var(--dy)) rotate(-180deg) scale(0.5); opacity: 0; } 15% { opacity: 1; } to { transform: none; opacity: 1; } }
@keyframes pk-flip { from { transform: rotateY(90deg) scale(1.15); opacity: 0.4; } to { transform: none; opacity: 1; } }
@keyframes pk-sweep { from { transform: translate(-50%, -50%); opacity: 1; } 80% { opacity: 1; } to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.7); opacity: 0; } }
@keyframes pk-turn { 50% { box-shadow: 0 0 0 0.75em rgb(255 214 10 / 0.35); } }
@keyframes pk-tense { 50% { transform: scale(1.08); } }
@keyframes pk-win { 50% { box-shadow: 0 0 0 0.8em rgb(255 214 10 / 0.4); } }
.pk-deal { animation: pk-deal 0.45s ease-out both; }
.pk-flip { animation: pk-flip 0.45s ease-out both; }
.pk-flip-slow { animation: pk-flip 1.1s cubic-bezier(0.6, 0, 0.3, 1) both; }
.pk-sweep { opacity: 0; animation: pk-sweep 0.75s ease-in both; }
.pk-turn { animation: pk-turn 1.1s ease-in-out infinite; }
.pk-tense { animation: pk-tense 0.8s ease-in-out infinite; }
.pk-win { animation: pk-win 1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .pk-deal, .pk-flip, .pk-flip-slow, .pk-sweep, .pk-turn, .pk-tense, .pk-win, .pk-arena .animate-pop-in { animation: none; }
  .pk-arena * { transition: none !important; }
}
`;
