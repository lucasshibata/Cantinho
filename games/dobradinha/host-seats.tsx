import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn } from "@party-games/ui";
import { MiniFan } from "./card-view";
import type { SeatInfo } from "./types";

export function Seat({ seat, player }: { seat: SeatInfo; player: PublicPlayer | undefined }) {
  if (!player) return null;
  return (
    <div
      className={cn(
        "flex min-w-44 flex-col items-center gap-2 rounded-3xl px-4 py-3 ring-4 transition-all",
        seat.isTurn ? "scale-105 bg-amber-300 text-ink ring-white" : "bg-ink-2/85 text-white ring-white/20",
        seat.removed && "opacity-40 grayscale",
      )}
      aria-current={seat.isTurn ? "true" : undefined}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar player={player} size="md" />
        <div className="min-w-0">
          <div className="max-w-36 truncate text-2xl font-black">{player.name}</div>
          <div className={cn("text-lg font-bold", seat.isTurn ? "text-ink" : "text-amber-300")}>
            {seat.points} {seat.points === 1 ? "ponto" : "pontos"}
          </div>
        </div>
      </div>
      <div className={cn("flex items-center gap-4", seat.isTurn ? "text-ink" : "text-white")}>
        <MiniFan count={seat.handCount} />
        <span className="inline-flex items-center gap-1 text-lg font-black tabular-nums" title="Pilha de pontos (quanto menos, melhor)">
          <Icon name="layers" /> {seat.pileCount}
        </span>
      </div>
      {seat.hasForgotten && (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-sm font-black text-white">
          <Icon name="alert" /> Ops! Esqueci! (-1)
        </span>
      )}
      {seat.isTurn && (
        <span className="text-sm font-black uppercase tracking-widest">Na vez</span>
      )}
    </div>
  );
}
