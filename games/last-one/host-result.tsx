import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { ART, mascotArt } from "./art";
import { CardView } from "./card-view";
import { sortHand } from "./deck";
import { joinNames } from "./text";
import { useCountdown } from "./turn-clock";
import type { HostView } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

/** Every hand revealed, with its points. */
function Hands({ view, byId }: { view: HostView; byId: ById }) {
  const { result } = view;
  if (!result) return null;
  const points = view.options.mode === "points";
  const lines = [...result.lines].sort(
    (a, b) =>
      Number(result.winnerIds.includes(b.playerId)) - Number(result.winnerIds.includes(a.playerId)) ||
      a.handPoints - b.handPoints,
  );
  return (
    <ol className={cn("grid w-full gap-2", lines.length > 4 && "grid-cols-2")}>
      {lines.map((line) => {
        const player = byId.get(line.playerId);
        const won = result.winnerIds.includes(line.playerId);
        return (
          <li
            key={line.playerId}
            className={cn("flex min-w-0 items-center gap-4 rounded-2xl px-4 py-2", won ? "bg-emerald-700" : "bg-ink-2/85")}
          >
            <span className="w-56 shrink-0 truncate text-2xl font-black">
              {won && <img src={ART.crown} alt="" className="mr-1 inline-block h-6 align-[-0.1em]" />}
              {player && <InlineAvatar player={player} />} {player?.name ?? "Jogador"}
            </span>
            <span className="flex min-w-0 flex-1 items-center" style={{ minHeight: "4.4rem" }}>
              {line.hand.length === 0 ? (
                <span className="text-xl font-bold">Ficou sem cartas!</span>
              ) : (
                sortHand(line.hand).map((card) => (
                  // Cards share the row: each slot shrinks and the cards overlap.
                  <span key={card.id} className="min-w-0 max-w-[3.2rem] flex-1 last:flex-none">
                    <CardView card={card} width="3rem" />
                  </span>
                ))
              )}
            </span>
            <span className="shrink-0 text-right leading-tight">
              <span className="block text-2xl font-black tabular-nums">
                {won ? `+${line.gained}` : line.handPoints} pts
              </span>
              <span className="block text-base font-bold text-white/85">
                {points ? `placar: ${line.total}` : won ? "ganhou" : "na mão"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Result({ view, byId }: { view: HostView; byId: ById }) {
  const next = useCountdown(view.nextRoundInMs, view.round);
  const final = view.phase === "final";
  const winners = final ? view.winnerIds : (view.result?.winnerIds ?? []);
  const names = joinNames(winners.map((id) => byId.get(id)?.name ?? "Jogador"));
  const verb = winners.length > 1 ? "dividem" : final ? "venceu" : "ganhou";
  return (
    <div className="flex w-full max-w-[96rem] flex-col items-center gap-4">
      <div className="flex items-center gap-6">
        <img src={mascotArt(final ? "campeao" : view.result?.locked ? "perdido" : "avisa")} alt="" className="h-44" />
        <h2 className="text-center text-6xl font-black text-pop-yellow">
          {names} {verb} {final ? "a partida" : `a rodada ${view.round}`}!
        </h2>
        {final && (
          <div className="relative grid h-44 rotate-6 animate-pop-in place-items-center">
            <img src={ART.goldenCard} alt="" className="h-44" />
            <span className="absolute flex flex-wrap justify-center px-2 text-5xl">
              {winners.map((id) => {
                const player = byId.get(id);
                return player && <InlineAvatar key={id} player={player} />;
              })}
            </span>
          </div>
        )}
      </div>
      {view.result?.locked && (
        <p className="text-2xl font-bold">Rodada travada: ninguém tinha o que comprar. Vence a mão mais leve.</p>
      )}
      <Hands view={view} byId={byId} />
      {view.options.mode === "points" && (
        <p className="text-2xl font-bold">
          Meta: {view.options.target} pontos
          {next !== null && ` · Próxima rodada em ${Math.ceil(next / 1000)}`}
        </p>
      )}
    </div>
  );
}
