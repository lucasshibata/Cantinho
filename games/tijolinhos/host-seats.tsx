"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn } from "@party-games/ui";
import { OPENED_ART } from "./art";
import { Art } from "./look";
import { TileBack } from "./tile-view";
import type { SeatView } from "./types";

export function SeatCard({
  seat,
  player,
  onTurn,
  openingReady,
  color,
}: {
  seat: SeatView;
  player: PublicPlayer | undefined;
  onTurn: boolean;
  openingReady: boolean | null;
  /** Color of the ring on the tiles this player changed. */
  color: string;
}) {
  const name = player?.name ?? "Jogador";
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 ring-4",
        onTurn ? "bg-amber-300 text-ink ring-amber-200" : "bg-ink-2/85 text-white ring-white/10",
        seat.removed && "opacity-40 grayscale",
      )}
    >
      {player && <PlayerAvatar player={player} size="md" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2 truncate text-2xl font-black">
          <span aria-hidden className="size-6 shrink-0 rounded-md ring-2 ring-ink" style={{ backgroundColor: color }} />
          <span className="truncate">{name}</span>
          {seat.autopilot && <Icon name="robot" label="Piloto automático" />}
        </span>
        <span className={cn("text-base font-bold", onTurn ? "text-ink/80" : "text-white/80")}>
          {seat.opened && !seat.removed && <Art src={OPENED_ART} className="mr-1.5 h-[1.4em] align-middle" />}
          {seat.removed
            ? "Saiu"
            : seat.opened
              ? "Abriu"
              : onTurn && openingReady
                ? "Ainda não abriu · abertura pronta"
                : "Ainda não abriu"}
        </span>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="flex items-center gap-1.5 text-2xl font-black tabular-nums">
          <TileBack size={20} /> {seat.rackCount}
        </span>
        <span className={cn("text-base font-bold tabular-nums", onTurn ? "text-ink/80" : "text-white/80")}>
          {seat.score} pts
        </span>
      </div>
    </div>
  );
}
