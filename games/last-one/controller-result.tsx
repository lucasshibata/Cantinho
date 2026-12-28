import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, cn } from "@party-games/ui";
import { CardView } from "./card-view";
import { sortHand } from "./deck";
import { joinNames } from "./text";
import { useCountdown } from "./turn-clock";
import type { Input, PlayerView } from "./types";

export function Result({
  view,
  meId,
  players,
  sendInput,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
  sendInput: (input: Input) => void;
}) {
  const next = useCountdown(view.nextRoundInMs, view.round);
  const final = view.phase === "final";
  const winners = final ? view.winnerIds : (view.result?.winnerIds ?? []);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "Jogador";
  const what = final ? "a partida" : "a rodada";
  const shared = winners.length > 1;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
      <h2 className="text-center text-3xl font-black leading-tight text-pop-yellow">
        {winners.includes(meId)
          ? shared
            ? `Você dividiu ${what}!`
            : `Você venceu ${what}!`
          : `${joinNames(winners.map(nameOf))} ${shared ? "dividem" : "venceu"} ${what}!`}
      </h2>
      <ul className="grid gap-2 landscape:grid-cols-2">
        {view.result?.lines.map((line) => (
          <li
            key={line.playerId}
            className={cn("rounded-2xl p-3", view.result?.winnerIds.includes(line.playerId) ? "bg-emerald-700" : "bg-ink-3")}
          >
            <p className="flex justify-between gap-2 text-lg font-black leading-tight">
              <span className="truncate">{line.playerId === meId ? "Você" : nameOf(line.playerId)}</span>
              <span className="shrink-0 tabular-nums">
                {line.gained > 0 ? `+${line.gained}` : `${line.handPoints} na mão`}
                {view.options.mode === "points" && ` · total ${line.total}`}
              </span>
            </p>
            {line.hand.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {sortHand(line.hand).map((card) => (
                  <CardView key={card.id} card={card} width="2rem" />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {next !== null && (
        <p className="text-center text-lg font-bold">Próxima rodada em {Math.ceil(next / 1000)}</p>
      )}
      {view.phase === "round_end" && view.canConfigure && (
        <BigButton className="shrink-0" onClick={() => sendInput({ type: "next_round" })}>
          Próxima rodada
        </BigButton>
      )}
    </div>
  );
}
