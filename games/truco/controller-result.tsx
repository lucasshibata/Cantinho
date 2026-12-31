"use client";

import { BigButton, Icon } from "@party-games/ui";
import { teamLabel } from "./controller-logic";
import { useSendOnce } from "./controller-hooks";
import type { Input, PlayerView, Team } from "./types";

export function Result({ view, sendInput }: { view: PlayerView; sendInput: (input: Input) => void }) {
  const send = useSendOnce(sendInput, `final-${view.matches}`);
  const winner: Team = view.winnerTeam ?? 0;
  const won = view.myTeam === winner;
  const mine: Team = view.myTeam ?? 0;
  const theirs: Team = mine === 0 ? 1 : 0;
  const names = view.seats
    .filter((s) => s.team === winner)
    .map((s) => s.name)
    .join(", ");
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-1 text-center">
      <Icon name="trophy" className="mx-auto text-6xl text-pop-yellow" />
      <h2 className="text-4xl leading-tight text-pop-yellow">
        {view.myTeam === null ? `${teamLabel(winner, null)} venceu!` : won ? "Ganhamos!" : "Perdemos essa…"}
      </h2>
      <p className="text-xl leading-tight">{names}</p>
      <p className="text-3xl leading-tight tabular-nums">
        {teamLabel(mine, view.myTeam)} {view.points[mine]} x {view.points[theirs]} {teamLabel(theirs, view.myTeam)}
      </p>
      <p className="text-lg leading-tight">
        {view.myTeam !== null && !won ? "A saideira é por conta do orgulho." : "Pode anotar no guardanapo."}
      </p>
      {view.canConfigure ? (
        <div className="flex flex-col gap-3 pb-2">
          <BigButton onClick={() => send({ type: "rematch", swapTeams: false })}>Revanche (mesmos times)</BigButton>
          <BigButton variant="secondary" onClick={() => send({ type: "rematch", swapTeams: true })}>
            Trocar times
          </BigButton>
          <BigButton variant="ghost" onClick={() => send({ type: "finish" })}>
            Ir para o placar
          </BigButton>
        </div>
      ) : (
        <p className="text-xl leading-tight">{view.leaderName ?? "O líder"} decide se tem revanche…</p>
      )}
    </div>
  );
}
