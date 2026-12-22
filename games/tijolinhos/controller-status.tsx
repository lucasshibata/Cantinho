"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { OPENED_ART, POOL_ART, POOL_EMPTY_ART } from "./art";
import { OPENING_MELD_SIZE, TIMER_WARNING_MS } from "./constants";
import { Art } from "./look";
import { seatColor } from "./marks";
import type { PlayerView } from "./types";

/** Milliseconds left, ticking locally between server updates (restarts on every new value/turn). */
export function useRemainingMs(ms: number | null, seq: number): number | null {
  const [tick, setTick] = useState<{ ms: number; seq: number; left: number } | null>(null);
  useEffect(() => {
    if (ms === null) return;
    const end = performance.now() + ms;
    const id = setInterval(() => {
      setTick({ ms, seq, left: Math.max(0, end - performance.now()) });
    }, 250);
    return () => clearInterval(id);
  }, [ms, seq]);
  if (ms === null) return null;
  return tick && tick.ms === ms && tick.seq === seq ? tick.left : ms;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Time of the turn on screen (mine or someone else's): red in the last seconds. */
export function TurnClock({ view }: { view: PlayerView }) {
  const turn = view.turn;
  const left = useRemainingMs(turn?.remainingMs ?? null, turn?.seq ?? 0);
  if (!turn) return null;
  if (left === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-white/85">
        <Icon name="timer" /> Sem limite
      </span>
    );
  }
  const urgent = left <= TIMER_WARNING_MS;
  return (
    <span
      role="timer"
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-black tabular-nums",
        urgent ? "animate-pulse bg-rose-600 text-white" : "bg-ink-3 text-white ring-1 ring-white/30",
      )}
    >
      <Icon name="timer" /> {formatClock(left)}
    </span>
  );
}

/** Before opening: does the draft already have a meld of 3+ tiles all from my rack? */
export function OpeningBadge({ ready }: { ready: boolean }) {
  const done = ready;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-black tabular-nums",
        done ? "bg-emerald-500 text-ink" : "bg-amber-300 text-ink",
      )}
    >
      {done ? "Abertura pronta" : `Abertura: falta um conjunto de ${OPENING_MELD_SIZE} só seu`}
    </span>
  );
}

/** Opponents (or every seat, for a spectator): name, tiles, opened, whose turn. */
export function SeatsList({
  view,
  meId,
  players,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
}) {
  const turnId = view.turn?.playerId ?? null;
  const seats = view.seats.filter((s) => s.playerId !== meId);
  return (
    <ul className="flex flex-col gap-1" aria-label="Jogadores">
      {seats.map((seat) => {
        const player = players.find((p) => p.id === seat.playerId);
        return (
          <li
            key={seat.playerId}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold",
              turnId === seat.playerId ? "bg-amber-300 text-ink" : "bg-ink-2/85 ring-1 ring-white/20",
              seat.removed && "opacity-50 line-through",
            )}
          >
            <span
              aria-hidden
              className="size-3.5 shrink-0 rounded ring-1 ring-ink"
              style={{ backgroundColor: seatColor(view.seats, seat.playerId) }}
            />
            {player && <InlineAvatar player={player} />}
            <span className="min-w-0 flex-1 truncate">{player?.name ?? "Jogador"}</span>
            {seat.autopilot && <Icon name="robot" label="Piloto automático" />}
            {seat.opened && <img src={OPENED_ART} alt="Já abriu" className="size-4" />}
            <span className="tabular-nums">{seat.rackCount}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function PoolCounter({ count, passes }: { count: number; passes: number }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-ink-2/85 px-2 py-1 text-xs font-bold ring-1 ring-white/20">
      <Art src={count === 0 ? POOL_EMPTY_ART : POOL_ART} className="h-6" />
      <span>
        Monte: <span className="tabular-nums">{count}</span>
        {count === 0 && passes > 0 ? ` · passes ${passes}` : ""}
      </span>
    </div>
  );
}
