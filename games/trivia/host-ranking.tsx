import { cn } from "@party-games/ui";
import { Avatar, nameOf, type Players } from "./host-player";
import { SURFACE } from "./look";
import type { HostView, RankingEntry } from "./types";

type ViewOf<P extends HostView["phase"]> = Extract<HostView, { phase: P }>;

export function RoundIntro({ view }: { view: ViewOf<"round_intro"> }) {
  const n = view.questionsInRound;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.5rem] text-center">
      <p className="rounded-full bg-ink-2/85 px-[1.5rem] py-[0.4rem] text-[2.2rem] font-bold">
        Rodada {view.round} de {view.totalRounds}
      </p>
      <h1 className="line-clamp-3 max-w-full animate-pop-in text-balance break-words text-[6rem] font-black leading-[1.15] [overflow-wrap:anywhere]">
        <span className="box-decoration-clone rounded-3xl bg-ink-2/85 px-[1.5rem]">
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
        "flex min-w-0 items-center gap-[1rem] rounded-2xl px-[1.2rem] ring-2",
        compact ? "h-[2.7rem] text-[1.5rem]" : "h-[5rem] text-[2.2rem]",
        entry.rank === 1 ? "bg-ink-3/90 ring-amber-300" : "bg-ink-2/85 ring-white/30",
      )}
    >
      <span className="w-[2.6em] shrink-0 font-black tabular-nums">{entry.rank}º</span>
      <Avatar players={players} id={entry.playerId} />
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
      <h1 className="line-clamp-2 max-w-full text-center text-[3.6rem] font-black leading-[1.2] [overflow-wrap:anywhere]">
        <span className="box-decoration-clone rounded-2xl bg-ink-2/85 px-[1.2rem]">
          {full ? `Fim da rodada: ${view.roundName}` : "Placar"}
        </span>
      </h1>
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
