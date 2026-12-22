"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { roundEndPose, type MascotPose } from "./art";
import { Mascot } from "./look";
import { rackPoints } from "./tiles";
import { TileView } from "./tile-view";
import type { Input, PlayerView, RoundEndReason, RoundLine } from "./types";

const REASON: Record<RoundEndReason, string> = {
  emptied: "Alguém baixou todas as peças!",
  blocked: "O monte acabou e ninguém joga mais.",
  abandoned: "Jogadores de menos: rodada encerrada.",
};

/** Seconds left of `ms`, ticking locally. */
function useSeconds(ms: number | null): number | null {
  const [tick, setTick] = useState<{ ms: number; left: number } | null>(null);
  useEffect(() => {
    if (ms === null) return;
    const end = performance.now() + ms;
    const id = setInterval(() => setTick({ ms, left: Math.max(0, end - performance.now()) }), 250);
    return () => clearInterval(id);
  }, [ms]);
  if (ms === null) return null;
  return Math.ceil((tick && tick.ms === ms ? tick.left : ms) / 1000);
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

function Line({ line, players, meId, winner, showRack }: { line: RoundLine; players: readonly PublicPlayer[]; meId: string; winner: boolean; showRack: boolean }) {
  const player = players.find((p) => p.id === line.playerId);
  return (
    <li
      className={cn(
        "flex flex-col gap-1 rounded-xl px-3 py-1.5",
        line.playerId === meId ? "bg-amber-300 text-ink" : "bg-black/30",
      )}
    >
      <div className="flex items-center gap-2 text-base font-black">
        {winner && <Icon name="trophy" label="Venceu" />}
        <span className="min-w-0 flex-1 truncate">
          {player && <InlineAvatar player={player} />} {player?.name ?? "Jogador"}
        </span>
        <span className={cn("tabular-nums", line.roundScore < 0 && line.playerId !== meId && "text-rose-300")}>
          {signed(line.roundScore)}
        </span>
        <span className="w-12 text-right text-lg tabular-nums">{line.total}</span>
      </div>
      {showRack && line.rack.length > 0 && (
        <div className="flex flex-wrap gap-0.5" style={{ ["--tile" as string]: "1.1rem" }}>
          {line.rack.map((id) => (
            <TileView key={id} tileId={id} />
          ))}
          <span className="ml-1 self-center text-xs font-bold">{rackPoints(line.rack)} pts</span>
        </div>
      )}
    </li>
  );
}

function Header({ pose, children }: { pose: MascotPose; children: React.ReactNode }) {
  return (
    <h2 className="flex items-center justify-center gap-2 text-2xl font-black text-amber-300">
      <Mascot pose={pose} className="h-20" />
      {children}
    </h2>
  );
}

/** Result of the round: racks revealed, points, total, countdown; the VIP can skip the wait. */
export function RoundEndPanel({ view, meId, players, send }: { view: PlayerView; meId: string; players: readonly PublicPlayer[]; send: (i: Input) => void }) {
  const secs = useSeconds(view.nextInMs);
  const result = view.lastRound;
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3" aria-label="Resultado da rodada">
      <Header pose={roundEndPose(result)}>Fim da rodada {result?.round ?? view.round}</Header>
      {result && <p className="text-center text-sm font-bold text-white/90">{REASON[result.reason]}</p>}
      <ul className="flex flex-col gap-1.5">
        {result?.lines.map((line) => (
          <Line key={line.playerId} line={line} players={players} meId={meId} winner={result.winnerIds.includes(line.playerId)} showRack />
        ))}
      </ul>
      {secs !== null && (
        <p className="text-center text-sm font-bold text-white/85">
          <Icon name="hourglass" /> Próxima rodada em {secs}s
        </p>
      )}
      {view.canConfigure && <BigButton onClick={() => send({ type: "next_round" })}>Próxima rodada</BigButton>}
    </section>
  );
}

/** Match over: ranking by total. */
export function FinalPanel({ view, meId, players }: { view: PlayerView; meId: string; players: readonly PublicPlayer[] }) {
  const secs = useSeconds(view.nextInMs);
  const lines = [...(view.lastRound?.lines ?? [])].sort((a, b) => b.total - a.total);
  const won = view.winnerIds.includes(meId);
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3" aria-label="Classificação final">
      <Header pose={won ? "campeao" : "acena"}>{won ? "Você venceu!" : "Fim da partida!"}</Header>
      <ul className="flex flex-col gap-1.5">
        {lines.map((line) => (
          <Line key={line.playerId} line={line} players={players} meId={meId} winner={view.winnerIds.includes(line.playerId)} showRack={false} />
        ))}
      </ul>
      {secs !== null && <p className="text-center text-sm font-bold text-white/85">Placar geral em {secs}s</p>}
    </section>
  );
}
