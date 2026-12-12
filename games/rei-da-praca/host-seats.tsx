"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { CardView } from "./card-view";
import { WIN_FAME } from "./constants";
import { MonsterBadge } from "./monster-badge";
import type { SeatView } from "./types";

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-ink/70">
      <div className={cn("h-full rounded-full", className)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** One monster on the TV: life, fame, energy, "Fixo" cards, spot and status. */
export function SeatCard({ seat, player }: { seat: SeatView; player: PublicPlayer | undefined }) {
  const out = !seat.alive || seat.removed;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-2xl p-3 ring-4",
        out ? "bg-ink-2/60 opacity-55 ring-transparent" : "bg-ink-2/85",
        seat.isTurn && !out ? "ring-amber-300" : "ring-transparent",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <MonsterBadge player={player} monsterIndex={seat.monsterIndex} size="sm" />
        <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs font-black uppercase">
          {seat.isTurn && !out && (
            <span className="rounded-full bg-amber-300 px-2 text-ink">Vez</span>
          )}
          {seat.spot && !out && (
            <span className="rounded-full bg-emerald-400 px-2 text-ink">
              {seat.spot === "praca" ? "na Praça" : "na Avenida"}
            </span>
          )}
          {out && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-700 px-2 text-white">
              <Icon name="skull" /> fora
            </span>
          )}
          {seat.autopilot && !out && (
            <span className="rounded-full bg-violet-500 px-2 text-white">piloto automático</span>
          )}
          {player?.isBot && <span className="rounded-full bg-sky-500 px-2 text-white">bot</span>}
        </div>
      </div>

      <div className="flex items-center gap-2 text-lg font-black text-white">
        <Icon name="heart" className="text-pink-400" />
        <span className="w-14 tabular-nums">
          {seat.hp}/{seat.maxHp}
        </span>
        <Bar value={seat.hp} max={seat.maxHp} className="bg-pink-400" />
      </div>
      <div className="flex items-center gap-2 text-lg font-black text-white">
        <Icon name="star" className="text-amber-300" />
        <span className="w-14 tabular-nums">
          {seat.fame}/{WIN_FAME}
        </span>
        <Bar value={seat.fame} max={WIN_FAME} className="bg-amber-300" />
      </div>
      <div className="flex items-center gap-2 text-lg font-black text-white">
        <Icon name="zap" className="text-yellow-300" />
        <span className="tabular-nums">{seat.energy}</span>
      </div>

      {seat.cardIds.length > 0 && (
        <div className="grid grid-cols-2 gap-1">
          {seat.cardIds.map((id, i) => (
            <CardView key={`${id}-${i}`} cardId={id} compact />
          ))}
        </div>
      )}
    </div>
  );
}
