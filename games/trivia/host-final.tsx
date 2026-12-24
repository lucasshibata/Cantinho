import { Icon, cn } from "@party-games/ui";
import { podiumSteps, type PodiumStep } from "./host-logic";
import { Avatar, nameOf, type Players } from "./host-player";
import { RankingRow } from "./host-ranking";
import { SURFACE } from "./look";
import type { HostView } from "./types";

/** Ordem de um pódio: 2º à esquerda, 1º no meio, 3º à direita. */
const PLACE: Record<1 | 2 | 3, { order: string; height: string; color: string }> = {
  1: { order: "order-2", height: "h-[12rem]", color: "bg-amber-300" },
  2: { order: "order-1", height: "h-[8.5rem]", color: "bg-slate-300" },
  3: { order: "order-3", height: "h-[6rem]", color: "bg-orange-400" },
};

function Step({ step, players }: { step: PodiumStep; players: Players }) {
  const place = PLACE[step.rank === 1 || step.rank === 2 ? step.rank : 3];
  const points = step.entries[0]?.points ?? 0;
  const crowded = step.entries.length > 2;
  return (
    <div className={cn("flex min-w-0 flex-1 animate-pop-in flex-col items-center", place.order)}>
      <ul className="flex w-full flex-wrap items-end justify-center gap-[0.5rem] pb-[0.5rem]">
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
          "flex w-full flex-col items-center justify-center rounded-t-3xl text-ink",
          place.height,
          place.color,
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
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[1rem] overflow-hidden">
      <header className="shrink-0 text-center">
        <h1 className="text-[3.6rem] font-black leading-[1.2]">
          <Icon name="trophy" className="text-amber-300" /> Fim de jogo!
        </h1>
        <p className="truncate text-[1.5rem] font-bold">
          <span className="rounded-full bg-ink-2/85 px-[1rem]">
            {view.quizTitle} · {n === 1 ? "1 pergunta" : `${n} perguntas`}
          </span>
        </p>
      </header>
      {view.ranking.every((entry) => entry.points === 0 && entry.correct === 0) ? (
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
