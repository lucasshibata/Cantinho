import type { PublicPlayer } from "@party-games/protocol";
import { ART, beanArt, frame, mascotArt } from "./art";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { VARIANT_RULES } from "./constants";
import { TEAM_THEME } from "./host-theme";
import { Picture } from "./look";
import { teamName } from "./text";
import type { HostView, Team } from "./types";

function FinalTeam({
  view,
  team,
  byId,
}: {
  view: HostView;
  team: Team;
  byId: ReadonlyMap<string, PublicPlayer>;
}) {
  const won = view.winnerTeam === team;
  const theme = TEAM_THEME[team];
  return (
    <div
      className={cn(
        "w-[36em] px-[1.8em] py-[1em] text-center",
        !won && "brightness-75",
      )}
      style={frame("board", "2em")}
    >
      <div className="flex items-center justify-center gap-[0.3em] text-[2.2em]" style={{ color: theme.soft }}>
        <Picture src={won ? ART.trophy : beanArt(team)} className="h-[1.4em]" />
        {teamName(team)}
      </div>
      <div className="text-[7em] leading-none tabular-nums">{view.points[team]}</div>
      <ul className="mt-[0.4em] flex flex-col gap-[0.3em] text-left">
        {view.seats
          .filter((s) => s.team === team)
          .map((seat) => {
            const player = byId.get(seat.playerId);
            const wins = view.wins[seat.playerId] ?? 0;
            return (
              <li key={seat.playerId} className="flex items-center gap-[0.8em]">
                {player ? (
                  <InlineAvatar player={player} className="text-[2.2em]" />
                ) : (
                  <Icon name="robot" className="text-[2.2em]" />
                )}
                <span className="min-w-0 flex-1 truncate text-[2em]">{seat.name}</span>
                {view.matches > 1 && (
                  <span className="whitespace-nowrap text-[1.5em] text-pop-yellow">
                    {wins} {wins === 1 ? "vitória" : "vitórias"}
                  </span>
                )}
              </li>
            );
          })}
      </ul>
    </div>
  );
}

export function Final({ view, byId }: { view: HostView; byId: ReadonlyMap<string, PublicPlayer> }) {
  const winner = view.winnerTeam;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[1.5em] text-center">
      <Picture src={ART.confetti} className="absolute left-0 top-0 size-[13em]" />
      <Picture src={ART.confetti} className="absolute right-0 top-0 size-[13em] -scale-x-100" />
      <Picture src={mascotArt("campeao")} className="absolute -left-[2em] bottom-0 size-[13em]" />
      <div>
        <div className="text-[1.8em]">
          {VARIANT_RULES[view.options.variant].label}
          {view.matches > 1 && ` · ${view.matches} partidas na conta`}
        </div>
        <h2 className="title-pop animate-pop-in text-[4em]">
          {winner === null ? "Fim de papo" : `${teamName(winner)} venceu!`}
        </h2>
      </div>
      <div className="flex items-start gap-[2em]">
        <FinalTeam view={view} team={0} byId={byId} />
        <FinalTeam view={view} team={1} byId={byId} />
      </div>
      <p className="rounded-full bg-ink-2/90 px-[1.2em] py-[0.2em]">
        <span className="text-[1.8em]">Quem manda na mesa pode pedir revanche no celular</span>
      </p>
    </div>
  );
}
