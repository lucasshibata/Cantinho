import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { ART, frame } from "./art";
import { awardValue } from "./host-logic";
import { AwardMedal, INK, PAPER, Picture, PointIcon, SpaceScene } from "./look";
import { AWARD_TEXTS } from "./text";
import type { AwardStep, HostView } from "./types";

type PlayerOf = (id: string) => PublicPlayer | undefined;

function Winners({ award, playerOf }: { award: AwardStep; playerOf: PlayerOf }) {
  const { winners, values } = award;
  if (!winners) {
    return (
<Picture src={ART.lantern} className="h-[13em] animate-pulse object-contain" />
    );
  }
  const rows = values
    ? [...values].sort((a, b) => b.value - a.value)
    : winners.map((w) => ({ playerId: w.playerId, value: null }));
  if (rows.length === 0) return <p className="animate-pop-in text-[3.4em]">Ninguém desta vez.</p>;
  return (
    <ul className="flex w-full flex-col gap-[0.5em]">
      {winners.length === 0 && <li className="text-center text-[2.6em]">Ninguém desta vez.</li>}
      {rows.map(({ playerId, value }) => {
        const won = winners.find((w) => w.playerId === playerId);
        const player = playerOf(playerId);
        return (
          <li
            key={playerId}
            className={cn("flex items-center gap-[1em] rounded-[1em] px-[1.2em] py-[0.25em]", won ? "animate-pop-in" : "opacity-60")}
            style={{ background: won ? "#ffe58a" : "#fbf6ea", border: `0.2em solid ${INK}` }}
          >
            <span className="flex min-w-0 flex-1 items-center gap-[0.35em] text-[2.6em] leading-none">
              {player && <InlineAvatar player={player} />}
              <span className="truncate">{player?.name ?? "Saiu"}</span>
            </span>
            {value !== null && <span className="text-[2em]">{awardValue(award.id, value)}</span>}
            <span className="flex w-[3.4em] items-center justify-end gap-[0.15em] text-[2.8em] tabular-nums">
              {won && (
                <>
                  +{won.points} <PointIcon />
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Awards({ view, playerOf }: { view: HostView; playerOf: PlayerOf }) {
  const { award } = view;
  const ranked = [...view.seats].filter((s) => !s.removed).sort((a, b) => b.points - a.points);
  return (
    <div className="flex h-full gap-[1.2em]">
      <section key={award?.index} className="flex min-w-0 flex-1 flex-col items-center gap-[1em] px-[4em] py-[3.4em] text-center" style={{ ...frame("gold", "5em"), color: INK }}>
        {award && (
          <>
            <div className="flex items-center gap-[2em]">
              <AwardMedal award={award.id} className="shrink-0 animate-pop-in text-[11em]" />
              <div className="flex flex-col gap-[0.9em]">
                <p className="text-[2em] leading-none">
                  Prêmio {award.index + 1} de {award.total}
                </p>
                <h2 className="animate-pop-in text-[5em] leading-none">{AWARD_TEXTS[award.id].title}</h2>
                <p className="text-[2.4em] leading-none">{AWARD_TEXTS[award.id].detail}</p>
              </div>
            </div>
            <div className="flex w-full flex-1 flex-col items-center justify-center">
              <Winners award={award} playerOf={playerOf} />
            </div>
          </>
        )}
      </section>
      <aside className="flex w-[32em] shrink-0 flex-col gap-[0.8em] p-[3em]" style={{ ...frame("wood", "5em"), color: PAPER }}>
        <SpaceScene kind="ceremony" className="h-[9.5em] w-full shrink-0 rounded-[0.6em]" />
        <h3 className="text-center text-[2.8em] leading-none">Pontos</h3>
        <ol className="flex flex-col gap-[0.8em]">
          {ranked.map((seat) => {
            const player = playerOf(seat.playerId);
            return (
              <li key={seat.playerId} className="flex items-center gap-[0.8em] rounded-[1em] px-[1em] py-[0.6em]" style={{ background: PAPER, color: INK }}>
                <span className="flex min-w-0 flex-1 items-center gap-[0.35em] text-[2.4em] leading-none">
                  {player && <InlineAvatar player={player} />}
                  <span className="truncate">{player?.name ?? "Saiu"}</span>
                </span>
                <span className="flex items-center gap-[0.2em] text-[3em] tabular-nums">
                  {seat.points} <PointIcon />
                </span>
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}
