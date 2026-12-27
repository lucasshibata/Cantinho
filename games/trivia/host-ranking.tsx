import { cn } from "@party-games/ui";
import { Avatar, nameOf, type Players } from "./host-player";
import { Mascot, SURFACE } from "./look";
import type { HostView, RankingEntry } from "./types";

type ViewOf<P extends HostView["phase"]> = Extract<HostView, { phase: P }>;

export function RoundIntro({ view }: { view: ViewOf<"round_intro"> }) {
  const n = view.questionsInRound;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.5rem] text-center">
      <Mascot pose="apresenta" className="size-[15rem]" />
      <p className="rounded-full bg-ink-2/85 px-[1.5rem] py-[0.4rem] text-[2.2rem] font-bold">
        Rodada {view.round} de {view.totalRounds}
      </p>
      <h1 className="nt-board max-w-full animate-pop-in px-[5rem] py-[2.4rem] text-[5rem] font-black leading-[1.15] [--f:3.2rem]">
        <span className="line-clamp-2 text-balance break-words [overflow-wrap:anywhere]">
          {view.roundName}
        </span>
      </h1>
      <p className="rounded-full bg-amber-300 px-[1.5rem] py-[0.4rem] text-[2.4rem] font-black text-ink">
        {n === 1 ? "1 pergunta" : `${n} perguntas`}
      </p>
    </div>
  );
}

export function RankingRow({
  entry,
  players,
  compact = false,
  showGained = true,
}: {
  entry: RankingEntry;
  players: Players;
  compact?: boolean;
  showGained?: boolean;
}) {
  return (
    <li
      className={cn(
        "flex min-w-0 items-center gap-[1rem] px-[calc(var(--h)*0.55)]",
        compact ? "text-[1.5rem] [--h:3rem]" : "text-[2.2rem] [--h:5rem]",
        entry.rank === 1 ? "nt-gold-row" : "nt-row",
      )}
    >
      <span className="w-[2.6em] shrink-0 font-black tabular-nums">{entry.rank}º</span>
      <Avatar players={players} id={entry.playerId} size={compact ? "xs" : "sm"} />
      <span className="min-w-0 flex-1 truncate font-bold">{nameOf(players, entry.playerId)}</span>
      {showGained && entry.gained > 0 && (
        <span className="font-bold tabular-nums text-emerald-300">+{entry.gained}</span>
      )}
      <span className="w-[4.5em] shrink-0 text-right font-black tabular-nums">{entry.points}</span>
    </li>
  );
}

/** Top 5 entre perguntas, ou a classificação inteira (até 12, em duas colunas) no fim da rodada. */
export function Ranking({
  view,
  players,
}: {
  view: ViewOf<"leaderboard" | "round_ranking">;
  players: Players;
}) {
  const full = view.phase === "round_ranking";
  const rows = Math.ceil(view.ranking.length / 2);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.5rem] overflow-hidden">
      <div className="flex max-w-full items-center gap-[1rem]">
        <Mascot pose="aplaude" className="size-[9rem]" />
        <h1 className="nt-board min-w-0 px-[3.5rem] py-[1.4rem] text-center text-[3.2rem] font-black leading-[1.2]">
          <span className="line-clamp-2 [overflow-wrap:anywhere]">
            {full ? `Fim da rodada: ${view.roundName}` : "Placar"}
          </span>
        </h1>
      </div>
      {view.ranking.length === 0 ? (
        <p className={cn(SURFACE, "p-[2rem] text-[2.2rem] font-bold")}>Ninguém no placar ainda.</p>
      ) : (
        <ol
          className={cn(
            "grid w-full gap-[0.8rem]",
            full ? "max-w-[96rem] grid-flow-col grid-cols-2" : "max-w-[60rem]",
          )}
          style={full ? { gridTemplateRows: `repeat(${rows}, auto)` } : undefined}
        >
          {view.ranking.map((entry) => (
            <RankingRow key={entry.playerId} entry={entry} players={players} />
          ))}
        </ol>
      )}
    </div>
  );
}
