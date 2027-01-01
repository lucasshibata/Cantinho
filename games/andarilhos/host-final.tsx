import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar } from "@party-games/ui";
import { ART, frame } from "./art";
import { travelerInfo } from "./config";
import { finalRanking, finishedViews, winnerTitle } from "./host-logic";
import { FramedPortrait, INK, PAPER, Painting, Picture, PointIcon, SPACE_COLORS, SpaceScene, TravelerPortrait } from "./look";
import { SPACE_NAMES } from "./text";
import type { HostView, SeatInfo } from "./types";

type PlayerOf = (id: string) => PublicPlayer | undefined;

function Row({ seat, player }: { seat: SeatInfo; player: PublicPlayer | undefined }) {
  const first = seat.place === 1;
  return (
    <li className="flex animate-pop-in items-center gap-[1em] rounded-[1.2em] px-[1em] py-[0.5em]" style={{ background: first ? "#ffe58a" : PAPER, color: INK, border: `0.3em solid ${player?.color ?? SPACE_COLORS.village}` }}>
      <span className="w-[1.8em] text-center text-[3.4em] leading-none">{seat.place === null ? "" : `${seat.place}º`}</span>
      <TravelerPortrait travelerId={seat.travelerId ?? ""} className="size-[5em] shrink-0" />
      <span className="min-w-[11.5em] flex-1">
        <span className="flex items-center gap-[0.3em] text-[2.6em] leading-none">
          {player && <InlineAvatar player={player} />}
          <span className="truncate">{player?.name ?? "Saiu"}</span>
        </span>
        <span className="block text-[1.7em] leading-tight">{seat.removed ? "Saiu da viagem" : travelerInfo(seat.travelerId ?? "")?.name}</span>
      </span>
      <span className="flex shrink-0 gap-[0.4em]">
        {finishedViews(seat).map((view) => (
          <Painting key={view} view={view} revealed={5} className="h-[2.6em] w-[6.5em]" />
        ))}
      </span>
      <span className="flex w-[4.2em] items-center justify-end gap-[0.2em] text-[3.2em] tabular-nums">
        {seat.points} <PointIcon />
      </span>
    </li>
  );
}

export function Final({ view, playerOf }: { view: HostView; playerOf: PlayerOf }) {
  const nameOf = (id: string) => playerOf(id)?.name ?? "Jogador";
  const ranked = finalRanking(view.seats);
  const winners = ranked.filter((s) => s.place === 1);
  return (
    <div className="flex h-full gap-[1.4em]">
      <section className="flex w-[34em] shrink-0 flex-col items-center gap-[1.2em] p-[2.4em] text-center" style={{ ...frame("gold", "5em"), color: INK }}>
        <h2 className="animate-pop-in text-balance text-[4.2em] leading-none">{winnerTitle(view.seats, nameOf)}</h2>
        <div className="flex flex-1 items-center justify-center gap-[1em]">
          {winners.map((seat) => (
            <div key={seat.playerId} className="relative animate-pop-in">
              <FramedPortrait travelerId={seat.travelerId ?? ""} className={winners.length > 1 ? "size-[11em]" : "size-[17em]"} />
              <Picture src={ART.laurel} className="absolute inset-[-9%] size-[118%] object-contain" />
            </div>
          ))}
        </div>
        <SpaceScene kind="arrival" className="h-[9em] w-[19.5em] shrink-0 rounded-[1em]" />
        {winners.flatMap((seat) => finishedViews(seat)).length > 0 && (
          <p className="text-[1.8em] leading-tight">
            Pinturas completas: {[...new Set(winners.flatMap((seat) => finishedViews(seat)))].map((v) => SPACE_NAMES[v]).join(", ")}
          </p>
        )}
      </section>
      <ol className="flex min-w-0 flex-1 flex-col justify-center gap-[0.9em]">
        {ranked.map((seat) => (
          <Row key={seat.playerId} seat={seat} player={playerOf(seat.playerId)} />
        ))}
      </ol>
    </div>
  );
}
