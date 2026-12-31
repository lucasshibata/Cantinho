import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { chips } from "./format";
import type { PlayerView, StandingLine } from "./types";

const net = (value: number) => (value > 0 ? `+${chips(value)}` : value < 0 ? `-${chips(-value)}` : "0");

function result(line: StandingLine | undefined): string {
  if (!line) return "Fim da partida";
  if (line.place === 1) return "Você venceu!";
  return `Você ficou em ${line.place}º`;
}

export function Final({ view, meId, players }: { view: PlayerView; meId: string; players: readonly PublicPlayer[] }) {
  const standings = view.standings ?? [];
  const mine = standings.find((l) => l.playerId === meId);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 text-center">
      <p className="shrink-0 text-3xl leading-tight text-pop-yellow">
        {mine?.place === 1 && <Icon name="trophy" className="mr-2" />}
        {result(mine)}
      </p>
      <ol className="flex min-h-0 flex-col gap-1.5 overflow-y-auto p-1">
        {standings.map((line) => {
          const player = players.find((p) => p.id === line.playerId);
          return (
            <li
              key={line.playerId}
              className={cn("flex items-center gap-2 rounded-2xl px-3 py-1.5 text-left text-xl", line.playerId === meId ? "bg-pop-yellow text-ink" : "bg-ink-3")}
            >
              <span className="w-8 shrink-0">{line.place}º</span>
              {player && <InlineAvatar player={player} />}
              <span className="min-w-0 flex-1 truncate">{player?.name ?? "Jogador"}</span>
              {line.net === null ? (
                <span className="shrink-0 tabular-nums">{chips(line.chips)}</span>
              ) : (
                <span className="shrink-0 text-right leading-none tabular-nums">
                  {net(line.net)}
                  <span className="block text-sm">{chips(line.chips)} fichas</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
