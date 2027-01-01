import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { ART, frame } from "./art";
import { capitalize } from "./controller-logic";
import { PeekCards } from "./controller-peek";
import { Glyph, InfluenceCard } from "./look";
import { describeEvent, type NameOf } from "./text";
import type { LogEntry, PlayerView, SeatInfo } from "./types";

/** Coins and hidden influences of a seat, or "Fora". */
export function SeatNumbers({ seat }: { seat: SeatInfo }) {
  if (seat.eliminated || seat.gone) return <span className="shrink-0 text-white/70">Fora</span>;
  return (
    <span className="flex shrink-0 items-center gap-2 tabular-nums">
      <span>
        <Glyph src={ART.coin} label="Moedas" /> {seat.coins}
      </span>
      <span>
        <Glyph src={ART.cardBack} label="Influências" /> {seat.hidden}
      </span>
    </span>
  );
}

export function Opponents({ view, meId, players }: { view: PlayerView; meId: string; players: readonly PublicPlayer[] }) {
  return (
    <ul className={cn("grid min-h-0 flex-1 content-start gap-1 overflow-y-auto", view.seats.length > 3 ? "grid-cols-3" : "grid-cols-2")}>
      {view.seats
        .filter((s) => s.playerId !== meId)
        .map((seat) => {
          const player = players.find((p) => p.id === seat.playerId);
          return (
            <li
              key={seat.playerId}
              className={cn(
                "min-w-0 px-2 py-1.5 text-base leading-tight",
                (seat.eliminated || seat.gone) && "opacity-75",
              )}
              style={frame(seat.eliminated || seat.gone ? "out" : seat.isTurn ? "turn" : "plate", "9px")}
            >
              <span className="flex items-center gap-1">
                {player && <InlineAvatar player={player} />}
                <span className="min-w-0 truncate">{seat.name}</span>
              </span>
              <SeatNumbers seat={seat} />
            </li>
          );
        })}
    </ul>
  );
}

/** My coins, my hidden influences and the ones I lost. */
export function MyRow({ view, meId }: { view: PlayerView; meId: string }) {
  const lost = view.seats.find((s) => s.playerId === meId)?.revealed ?? [];
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 py-1" style={frame("plate")}>
      <p className="shrink-0 text-center leading-none">
        <span className="block text-3xl tabular-nums text-pop-yellow">
          <Glyph src={ART.coin} /> {view.coins}
        </span>
        <span className="text-base">{view.coins === 1 ? "moeda" : "moedas"}</span>
      </p>
      {view.hand.length > 0 && <PeekCards cards={view.hand} width="min(3.25rem, 6.5dvh)" />}
      {lost.length > 0 && (
        <div className="flex shrink-0 gap-1">
          {lost.map((character, i) => (
            <InfluenceCard key={i} character={character} width="2.75rem" lost />
          ))}
        </div>
      )}
    </div>
  );
}

/** Latest moves, newest first. */
export function History({ log, nameOf, limit }: { log: readonly LogEntry[]; nameOf: NameOf; limit?: number }) {
  const lines = [...log]
    .reverse()
    .map((entry) => ({ seq: entry.seq, text: describeEvent(entry.event, nameOf) }))
    .filter((line): line is { seq: number; text: string } => line.text !== null)
    .slice(0, limit);
  return (
    <ul className="flex flex-col gap-1">
      {lines.map((line) => (
        <li key={line.seq} className="px-3 py-1.5 text-lg leading-tight" style={frame("panel", "9px")}>
          {capitalize(line.text)}
        </li>
      ))}
    </ul>
  );
}
