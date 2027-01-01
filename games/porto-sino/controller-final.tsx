import { mascotArt, medalArt } from "./art";
import { ArtButton, Picture } from "./look";
import type { Input, PlayerView } from "./types";

export function Final({ view, meId, locked, send }: { view: PlayerView; meId: string; locked: boolean; send: (input: Input) => void }) {
  const winner = view.seats.find((s) => s.playerId === view.winnerId);
  const place = view.seats.find((s) => s.playerId === meId)?.place ?? null;
  const won = view.winnerId === meId;
  const art = medalArt(place);
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-1 text-center">
      <div className="flex h-[24dvh] shrink-0 items-end justify-center gap-2">
        <Picture src={mascotArt(won ? "campeao" : place === null ? "acena" : "triste")} className="h-full" />
        {art && <Picture src={art} className="h-3/5" />}
      </div>
      <h2 className="text-4xl leading-tight text-pop-yellow">{won ? "Você venceu!" : `${winner?.name ?? "Ninguém"} venceu!`}</h2>
      {place !== null && !won && <p className="text-2xl leading-tight">Você ficou em {place}º lugar.</p>}
      {view.isLeader ? (
        <>
          <ArtButton disabled={locked} onClick={() => send({ type: "rematch" })}>
            Revanche
          </ArtButton>
          <ArtButton look="dark" disabled={locked} onClick={() => send({ type: "finish" })}>
            Ir para o placar
          </ArtButton>
        </>
      ) : (
        <p className="text-xl leading-tight">{view.leaderName ?? "O líder"} decide se tem revanche.</p>
      )}
    </div>
  );
}
