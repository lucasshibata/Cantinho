"use client";

import type { PublicPlayer, ScoreEntry } from "@party-games/protocol";
import { useEffect, useState } from "react";
import { cn } from "./cn";
import { Icon } from "./icon";
import { PlayerAvatar } from "./player-avatar";

export interface ScoreboardLabels {
  points: string;
  gained: (points: number) => string;
}

export interface ScoreboardProps {
  players: readonly PublicPlayer[];
  results: readonly ScoreEntry[];
  labels: ScoreboardLabels;
  /** TV layout (large rows) or phone layout. */
  size?: "tv" | "phone";
  /** Player to highlight (phone: "me"). */
  highlightId?: string;
  className?: string;
}

const ROW_REM = { tv: 6.5, phone: 4.5 } as const;
const GAP_REM = { tv: 0.75, phone: 0.5 } as const;

/** Counts from `from` to `to` over `durationMs`; restarts when `to` changes. */
function useCountUp(from: number, to: number, active: boolean, durationMs = 1100): number {
  const [value, setValue] = useState(from);

  useEffect(() => {
    if (!active) {
      setValue(from);
      return;
    }
    let frame = 0;
    const startedAt = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, active, durationMs]);

  return value;
}

interface RowProps {
  player: PublicPlayer;
  entry: ScoreEntry;
  position: number;
  revealed: boolean;
  size: "tv" | "phone";
  labels: ScoreboardLabels;
  highlighted: boolean;
}

function ScoreRow({ player, entry, position, revealed, size, labels, highlighted }: RowProps) {
  const before = entry.total - entry.gained;
  const total = useCountUp(before, entry.total, revealed);
  const tv = size === "tv";
  const medalColors = ["text-yellow-300", "text-slate-200", "text-amber-600"];
  const medalColor = revealed ? medalColors[position] : undefined;
  const medal = medalColor ? <Icon name="medal" className={medalColor} /> : undefined;

  return (
    <li
      className={cn(
        "absolute inset-x-0 flex items-center gap-4 rounded-3xl px-4 transition-transform duration-1000 ease-[cubic-bezier(0.3,1.2,0.4,1)]",
        highlighted ? "bg-pop-pink/40 ring-4 ring-pop-yellow" : "bg-white/10",
        position === 0 && revealed && !highlighted && "bg-pop-yellow/25",
      )}
      style={{
        height: `${ROW_REM[size]}rem`,
        transform: `translateY(${position * (ROW_REM[size] + GAP_REM[size])}rem)`,
      }}
    >
      <span className={cn("w-12 text-center font-black", tv ? "text-4xl" : "text-2xl")}>
        {medal ?? position + 1}
      </span>
      <PlayerAvatar player={player} size={tv ? "md" : "sm"} />
      <span className={cn("min-w-0 flex-1 truncate font-extrabold", tv ? "text-3xl" : "text-xl")}>
        {player.name}
      </span>
      <span
        className={cn(
          "font-black text-pop-lime transition-opacity duration-500",
          tv ? "text-3xl" : "text-xl",
          revealed && entry.gained > 0 ? "opacity-100" : "opacity-0",
        )}
      >
        {labels.gained(entry.gained)}
      </span>
      <span
        className={cn(
          "min-w-[4ch] text-right font-black tabular-nums",
          tv ? "text-5xl" : "text-3xl",
        )}
      >
        {total}
        <span className={cn("ml-1 font-bold text-white/60", tv ? "text-xl" : "text-sm")}>
          {labels.points}
        </span>
      </span>
    </li>
  );
}

/**
 * Animated ranking. Starts in the order before this game's points, then
 * re-sorts to the final order while the totals count up.
 */
export function Scoreboard({
  players,
  results,
  labels,
  size = "tv",
  highlightId,
  className,
}: ScoreboardProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), 900);
    return () => clearTimeout(timer);
  }, []);

  const byId = new Map(players.map((player) => [player.id, player]));
  const rows = results.filter((entry) => byId.has(entry.playerId));
  const order = [...rows].sort((a, b) =>
    revealed
      ? a.rank - b.rank || b.total - a.total
      : b.total - b.gained - (a.total - a.gained) || a.rank - b.rank,
  );
  const position = new Map(order.map((entry, index) => [entry.playerId, index]));
  const height = rows.length * (ROW_REM[size] + GAP_REM[size]);

  return (
    <ol className={cn("relative w-full", className)} style={{ height: `${height}rem` }}>
      {rows.map((entry) => {
        const player = byId.get(entry.playerId);
        if (!player) return null;
        return (
          <ScoreRow
            key={entry.playerId}
            player={player}
            entry={entry}
            position={position.get(entry.playerId) ?? 0}
            revealed={revealed}
            size={size}
            labels={labels}
            highlighted={entry.playerId === highlightId}
          />
        );
      })}
    </ol>
  );
}
