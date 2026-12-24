import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import type { HostView, RoundScoreLine } from "./types";

type ById = Map<string, PublicPlayer>;

function Name({ id, byId }: { id: string; byId: ById }) {
  const p = byId.get(id);
  if (!p) return <span>Jogador</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <InlineAvatar player={p} /> {p.name}
    </span>
  );
}

function accumulated(view: HostView, playerId: string): number {
  return view.seats.find((s) => s.playerId === playerId)?.points ?? 0;
}

function RoundTable({
  view,
  byId,
  lines,
}: {
  view: HostView;
  byId: ById;
  lines: RoundScoreLine[];
}) {
  return (
    <table className="w-full overflow-hidden rounded-3xl bg-ink-2/85 text-2xl text-white">
      <thead>
        <tr className="bg-ink-3/90 text-base uppercase tracking-wider text-white/85">
          <th scope="col" className="px-4 py-3 text-left">
            Jogador
          </th>
          <th scope="col" className="px-4 py-3">
            Pilha
          </th>
          <th scope="col" className="px-4 py-3">
            Posição
          </th>
          <th scope="col" className="px-4 py-3">
            Pontos
          </th>
          <th scope="col" className="px-4 py-3">
            Esquecido
          </th>
          <th scope="col" className="px-4 py-3">
            Total
          </th>
          <th scope="col" className="px-4 py-3">
            Acumulado
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.playerId} className="border-t border-white/15 text-center font-bold">
            <td className="px-4 py-3 text-left font-black">
              <Name id={line.playerId} byId={byId} />
            </td>
            <td className="px-4 py-3 tabular-nums">{line.pileCount}</td>
            <td className="px-4 py-3">
              {line.position}º
              {line.tied && (
                <span className="ml-2 rounded-full bg-sky-300 px-2 py-0.5 text-sm font-black text-sky-950">
                  empate
                </span>
              )}
            </td>
            <td className="px-4 py-3 tabular-nums">{line.positionPoints}</td>
            <td
              className={cn("px-4 py-3 tabular-nums", line.forgottenPenalty < 0 && "text-rose-300")}
            >
              {line.forgottenPenalty < 0 ? line.forgottenPenalty : "-"}
            </td>
            <td className="px-4 py-3 text-3xl font-black tabular-nums text-amber-300">
              {line.total}
            </td>
            <td className="px-4 py-3 tabular-nums">{accumulated(view, line.playerId)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function RoundEnd({ view, byId }: { view: HostView; byId: ById }) {
  const result = view.lastResult;
  if (!result) return null;
  const lines: RoundScoreLine[] = [...result.lines].sort((a, b) => a.position - b.position);
  return (
    <div className="flex w-full max-w-5xl flex-col items-center gap-5">
      <h2 className="text-5xl font-black text-amber-300">Fim da rodada {result.round}</h2>
      <RoundTable view={view} byId={byId} lines={lines} />
      <p className="text-xl font-bold text-white/85">
        Menos cartas na pilha vale mais pontos.
        {view.nextRoundInMs !== null && (
          <>
            {" "}
            <Icon name="timer" /> Próxima rodada em {Math.ceil(view.nextRoundInMs / 1000)}s
          </>
        )}
      </p>
    </div>
  );
}

export function Final({ view, byId }: { view: HostView; byId: ById }) {
  // Winners first: with equal points the tie-break (fewer cards) decides who is on top.
  const won = (id: string) => Number(view.winnerIds.includes(id));
  const ranking = [...view.seats].sort(
    (a, b) => won(b.playerId) - won(a.playerId) || b.points - a.points,
  );
  const winners = view.winnerIds
    .map((id) => byId.get(id)?.name)
    .filter((n): n is string => Boolean(n));
  const biggest = view.stats.biggestDouble;
  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-5">
      <div className="flex items-center gap-6">
        <img src="/dobradinha/bobo-campeao.webp" alt="" className="h-48 shrink-0" />
        <h2 className="text-center text-6xl font-black text-amber-300">
          {winners.length > 1
            ? `${winners.join(" e ")} dividem a vitória!`
            : `${winners[0] ?? "Ninguém"} venceu!`}
        </h2>
      </div>
      <ol className="flex w-full flex-col gap-2">
        {ranking.map((seat, i) => {
          return (
            <li
              key={seat.playerId}
              className={cn(
                "flex items-center justify-between rounded-2xl px-6 py-3 text-3xl font-black",
                won(seat.playerId) ? "bg-amber-300 text-ink" : "bg-ink-2/85 text-white",
              )}
            >
              <span className="inline-flex items-center gap-3">
                <span className="w-10 tabular-nums">{i + 1}º</span>
                <Name id={seat.playerId} byId={byId} />
              </span>
              <span className="tabular-nums">
                {seat.points} pts
                <span className="ml-4 text-xl font-bold opacity-80">
                  {view.stats.pilesTaken[seat.playerId] ?? 0} pilhas pegas
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {biggest && (
        <p className="rounded-2xl bg-ink-2/85 px-6 py-3 text-2xl font-bold text-white">
          <Icon name="zap" /> Maior dobro:{" "}
          <strong className="text-amber-300">{biggest.value}</strong> por{" "}
          <Name id={biggest.playerId} byId={byId} />
        </p>
      )}
      {view.lastResult && (
        <section className="flex w-full flex-col items-center gap-2">
          <h3 className="text-2xl font-black text-white">Rodada {view.lastResult.round}</h3>
          <RoundTable
            view={view}
            byId={byId}
            lines={[...view.lastResult.lines].sort((a, b) => a.position - b.position)}
          />
        </section>
      )}
    </div>
  );
}
