import { cn } from "@party-games/ui";
import { ART } from "./art";
import { podiumSteps, type PodiumStep } from "./host-logic";
import { Avatar, nameOf, type Players } from "./host-player";
import { RankingRow } from "./host-ranking";
import { Art, Mascot, SURFACE } from "./look";
import type { HostView } from "./types";

/** Ordem de um pódio: 2º à esquerda, 1º no meio, 3º à direita. */
const PLACE: Record<1 | 2 | 3, { order: string; height: string; frame: string }> = {
  1: { order: "order-2", height: "h-[15rem]", frame: "nt-gold" },
  2: { order: "order-1", height: "h-[12.5rem]", frame: "nt-silver" },
  3: { order: "order-3", height: "h-[10.5rem]", frame: "nt-bronze" },
};

function Step({ step, players }: { step: PodiumStep; players: Players }) {
  const place = PLACE[step.rank === 1 || step.rank === 2 ? step.rank : 3];
  const points = step.entries[0]?.points ?? 0;
  const crowded = step.entries.length > 2;
  return (
    <div className={cn("relative flex min-w-0 flex-1 animate-pop-in flex-col items-center", place.order)}>
      {step.rank === 1 && (
        <>
          <Art src={ART.confetti} className="absolute bottom-[17rem] h-[16rem] w-[22rem]" />
          <Art src={ART.burst} className="absolute bottom-[12rem] size-[17rem]" />
          <Art src={ART.crown} className="relative w-[4.5rem]" />
        </>
      )}
      <ul className="relative flex w-full flex-wrap items-end justify-center gap-[0.5rem] pb-[0.5rem]">
        {step.entries.map((entry) => (
          <li key={entry.playerId} className="flex min-w-0 max-w-full flex-col items-center">
            <Avatar players={players} id={entry.playerId} size={crowded ? "sm" : "lg"} />
            {!crowded && (
              <span className="max-w-[14rem] truncate rounded-full bg-ink-2/85 px-[0.8rem] text-[1.6rem] font-bold">
                {nameOf(players, entry.playerId)}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div
        className={cn(
          "flex w-full flex-col items-center justify-center px-[2.5rem] pb-[1.2rem] pt-[3rem] text-ink",
          place.height,
          place.frame,
        )}
      >
        <span className="text-[3.6rem] font-black leading-none">{step.rank}º</span>
        <span className="text-[1.5rem] font-bold">{points} pontos</span>
      </div>
    </div>
  );
}

export function Final({
  view,
  players,
}: {
  view: Extract<HostView, { phase: "final" }>;
  players: Players;
}) {
  const steps = podiumSteps(view.ranking);
  const n = view.questionsPlayed;
  const nobodyScored = view.ranking.every((entry) => entry.points === 0 && entry.correct === 0);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[1rem] overflow-hidden">
      <header className="flex shrink-0 items-center justify-center gap-[1rem]">
        <Mascot pose={nobodyScored ? "triste" : "campeao"} className="size-[9rem]" />
        <div className="nt-board min-w-0 px-[3.5rem] py-[1.2rem] text-center">
          <h1 className="text-[3.2rem] font-black leading-[1.1]">Fim de jogo!</h1>
          <p className="truncate text-[1.5rem] font-bold">
            {view.quizTitle} · {n === 1 ? "1 pergunta" : `${n} perguntas`}
          </p>
        </div>
      </header>
      {nobodyScored ? (
        <div className="flex flex-1 items-center justify-center">
          <p className={cn(SURFACE, "p-[2rem] text-[2.4rem] font-bold")}>
            Ninguém pontuou desta vez.
          </p>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] gap-[2rem]">
          <div className="flex min-w-0 items-end gap-[0.8rem]">
            {steps.map((step) => (
              <Step key={step.rank} step={step} players={players} />
            ))}
          </div>
          <ol className="flex min-h-0 min-w-0 flex-col justify-center gap-[0.3rem]">
            {view.ranking.map((entry) => (
              <RankingRow
                key={entry.playerId}
                entry={entry}
                players={players}
                compact
                showGained={false}
              />
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
