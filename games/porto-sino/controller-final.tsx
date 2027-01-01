import { BigButton, Icon } from "@party-games/ui";
import type { Input, PlayerView } from "./types";

export function Final({ view, meId, locked, send }: { view: PlayerView; meId: string; locked: boolean; send: (input: Input) => void }) {
  const winner = view.seats.find((s) => s.playerId === view.winnerId);
  const place = view.seats.find((s) => s.playerId === meId)?.place ?? null;
  const won = view.winnerId === meId;
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-1 text-center">
      <Icon name="trophy" className="mx-auto shrink-0 text-7xl text-pop-yellow" />
      <h2 className="text-4xl leading-tight text-pop-yellow">{won ? "Você venceu!" : `${winner?.name ?? "Ninguém"} venceu!`}</h2>
      {place !== null && !won && <p className="text-2xl leading-tight">Você ficou em {place}º lugar.</p>}
      {view.isLeader ? (
        <>
          <BigButton disabled={locked} onClick={() => send({ type: "rematch" })}>
            Revanche
          </BigButton>
          <BigButton variant="ghost" disabled={locked} onClick={() => send({ type: "finish" })}>
            Ir para o placar
          </BigButton>
        </>
      ) : (
        <p className="text-xl leading-tight">{view.leaderName ?? "O líder"} decide se tem revanche.</p>
      )}
    </div>
  );
}
