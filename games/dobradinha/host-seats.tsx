import type { PublicPlayer } from "@party-games/protocol";
import { PlayerAvatar, cn } from "@party-games/ui";
import { FORGOTTEN_CARD_URL, MiniFan } from "./card-view";
import type { SeatInfo } from "./types";

export function Seat({
  seat,
  player,
  leader,
}: {
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  /** Most points so far: wears the crown. */
  leader: boolean;
}) {
  if (!player) return null;
  return (
    <div
      className={cn(
        "relative flex min-w-44 flex-col items-center gap-2 rounded-3xl px-4 py-3 ring-4 transition-all",
        seat.isTurn ? "scale-105 bg-amber-300 text-ink ring-white" : "bg-ink-2/85 text-white ring-white/20",
        seat.removed && "opacity-40 grayscale",
      )}
      aria-current={seat.isTurn ? "true" : undefined}
    >
      {leader && (
        <img
          src="/dobradinha/coroa.webp"
          alt="Na liderança"
          className="absolute -top-7 left-1/2 h-10 -translate-x-1/2 drop-shadow-[0_2px_0_rgb(0_0_0/0.5)]"
        />
      )}
      <div className="flex items-center gap-3">
        <PlayerAvatar player={player} size="md" />
        <div className="min-w-0">
          <div className="max-w-36 truncate text-2xl font-black">{player.name}</div>
          <div className={cn("text-lg font-bold", seat.isTurn ? "text-ink" : "text-amber-300")}>
            {seat.points} {seat.points === 1 ? "ponto" : "pontos"}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <MiniFan count={seat.handCount} />
        <span
          className="inline-flex items-center gap-1 text-lg font-black tabular-nums"
          title="Pilha de pontos (quanto menos, melhor)"
        >
          <img src="/dobradinha/pilha.webp" alt="Pilha" className="h-8" /> {seat.pileCount}
        </span>
        {seat.hasForgotten && (
          <span className="inline-flex items-center gap-1 text-lg font-black text-rose-500" title="Ops! Esqueci! (-1 ponto)">
            <img src={FORGOTTEN_CARD_URL} alt="Ops! Esqueci!" className="h-12 -rotate-6" /> -1
          </span>
        )}
      </div>
      {seat.isTurn && <span className="text-sm font-black uppercase tracking-widest">Na vez</span>}
    </div>
  );
}
