"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { CROWN_ART, roundEndPose } from "./art";
import { Art, Mascot } from "./look";
import { TileView } from "./tile-view";
import type { HostView, RoundResult } from "./types";

const REASON: Record<RoundResult["reason"], string> = {
  emptied: "Esvaziou o suporte",
  blocked: "Monte vazio e ninguém joga: vence quem tem menos pontos",
  abandoned: "Jogadores saíram: rodada sem vencedor",
};

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export function RoundEnd({
  view,
  byId,
  onNext,
}: {
  view: HostView;
  byId: Map<string, PublicPlayer>;
  onNext: () => void;
}) {
  const last = view.lastRound;
  if (!last) return null;
  const emptied = last.reason === "emptied";
  const secs = view.nextInMs === null ? null : Math.ceil(view.nextInMs / 1000);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
      <div className="flex items-center gap-6">
        <Mascot pose={roundEndPose(last)} className="h-[18vh] max-h-[13rem]" />
        <div className="tj-sign text-center text-ink">
          <h2 className="text-5xl font-black">{emptied ? "Tijolinhos!" : `Fim da rodada ${last.round}`}</h2>
          <p className="text-2xl font-bold">{REASON[last.reason]}</p>
        </div>
      </div>
      <div className="tj-board flex w-full max-w-6xl flex-col gap-2">
        {last.lines.map((line) => {
          const p = byId.get(line.playerId);
          const winner = last.winnerIds.includes(line.playerId);
          return (
            <div
              key={line.playerId}
              className={cn(
                "flex items-center gap-4 rounded-2xl px-4 py-2",
                winner ? "bg-amber-300 text-ink" : "bg-ink-2/85 text-white",
              )}
            >
              <span className="w-56 shrink-0 truncate text-2xl font-black">
                {p && <InlineAvatar player={p} />} {p?.name ?? "Jogador"}
                {winner && <Art src={CROWN_ART} className="ml-2 h-[1.1em] align-middle" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1" style={{ ["--tile" as string]: "28px" }}>
                {line.rack.length === 0 ? (
                  <span className="text-lg font-bold opacity-80">Sem peças</span>
                ) : (
                  line.rack.map((id) => <TileView key={id} tileId={id} />)
                )}
              </div>
              <span className="w-20 shrink-0 text-right text-lg font-bold tabular-nums">{line.rackPoints} pts</span>
              <span className="w-24 shrink-0 text-right text-3xl font-black tabular-nums">{signed(line.roundScore)}</span>
              <span className="w-28 shrink-0 text-right text-xl font-bold tabular-nums">Total {line.total}</span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onNext}
          className="rounded-full bg-amber-300 px-8 py-3 text-2xl font-black text-ink focus-visible:outline focus-visible:outline-4 focus-visible:outline-white"
        >
          Próxima rodada
        </button>
        {secs !== null && (
          <span className="text-xl font-bold text-white/85 tabular-nums" role="status">
            Começa em {secs}
          </span>
        )}
      </div>
    </div>
  );
}

export function Final({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const ranking = [...view.seats].sort((a, b) => b.score - a.score);
  return (
    <div className="flex w-full max-w-7xl items-center justify-center gap-8">
      <div className="flex shrink-0 flex-col items-center gap-4">
        <Mascot pose="campeao" className="h-[36vh] max-h-[24rem]" />
        <h2 className="tj-sign text-5xl font-black text-ink">Fim de jogo!</h2>
      </div>
      <div className="tj-board flex min-w-0 flex-1 flex-col gap-2">
        {ranking.map((seat, i) => {
          const p = byId.get(seat.playerId);
          const winner = view.winnerIds.includes(seat.playerId);
          return (
            <div
              key={seat.playerId}
              className={cn(
                "flex items-center gap-4 rounded-2xl px-5 py-3 text-3xl font-black",
                winner ? "bg-amber-300 text-ink" : "bg-ink-2/85 text-white",
                seat.removed && "opacity-50",
              )}
            >
              <span className="w-14 tabular-nums">{i + 1}º</span>
              <span className="flex-1 truncate">
                {p && <InlineAvatar player={p} />} {p?.name ?? "Jogador"}
                {winner && <Art src={CROWN_ART} className="ml-2 h-[1.1em] align-middle" />}
              </span>
              <span className="text-5xl tabular-nums">{seat.score}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
