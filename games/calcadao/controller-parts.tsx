"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { BoardView } from "./board-view";
import { Sheet } from "./rules-sheet";
import { COLOR_LABEL } from "./stone-view";
import type { PlayerView } from "./types";

/** Seconds left, ticking locally between server updates. */
export function useCountdown(ms: number | null): number | null {
  const [tick, setTick] = useState<{ ms: number; left: number } | null>(null);
  useEffect(() => {
    if (ms === null) return;
    const end = performance.now() + ms;
    const id = setInterval(() => {
      setTick({ ms, left: Math.max(0, end - performance.now()) });
    }, 250);
    return () => clearInterval(id);
  }, [ms]);
  if (ms === null) return null;
  const left = tick && tick.ms === ms ? tick.left : ms;
  return Math.ceil(left / 1000);
}

function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3", className)}>{children}</div>;
}

/** My round summary shown during the `tiling` pause. */
export function TilingPanel({ view, meId }: { view: PlayerView; meId: string }) {
  const secs = useCountdown(view.nextInMs);
  const report = view.lastTiling;
  const line = report?.lines.find((l) => l.playerId === meId);
  return (
    <Panel>
      <h2 className="text-2xl font-black text-amber-300">Fim da rodada {report?.round ?? view.round}</h2>
      {view.endTriggered && (
        <p className="rounded-xl bg-rose-600 px-3 py-1 text-center text-base font-black" role="status">
          <Icon name="flag" /> Última rodada! Fim de jogo
        </p>
      )}
      {line ? (
        <>
          {line.placements.length === 0 ? (
            <p className="text-base font-bold text-white/85">Nenhuma pedra assentada.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-base font-bold">
              {line.placements.map((p) => (
                <li key={`${p.row}-${p.col}`} className="flex justify-between gap-3">
                  <span>
                    Fileira {p.row + 1}: {COLOR_LABEL[p.color]}
                  </span>
                  <span className="tabular-nums text-emerald-300">+{p.points}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-between gap-3 text-base font-bold">
            <span>Entulho</span>
            <span className={cn("tabular-nums", line.floorPenalty < 0 ? "text-rose-300" : "text-white/85")}>
              {line.floorPenalty}
            </span>
          </div>
          <div className="flex justify-between gap-3 border-t border-white/25 pt-2 text-xl font-black">
            <span>
              {line.scoreBefore} → total
            </span>
            <span className="tabular-nums text-amber-300">{line.scoreAfter}</span>
          </div>
        </>
      ) : (
        <p className="text-base font-bold text-white/85">Você não jogou esta rodada.</p>
      )}
      {secs !== null && (
        <p className="text-center text-sm font-bold text-white/85">
          <Icon name="hourglass" /> Próxima rodada em {secs}s
        </p>
      )}
    </Panel>
  );
}

/** Final ranking with the bonus breakdown. */
export function FinalPanel({
  view,
  me,
  players,
}: {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
}) {
  const mine = view.endBonuses.find((b) => b.playerId === me.id);
  return (
    <Panel className="gap-3">
      <h2 className="text-center text-3xl font-black text-amber-300">
        {view.winnerIds.includes(me.id) ? "Você venceu!" : mine ? `Você ficou em ${mine.position}º` : "Fim da partida!"}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {view.endBonuses.map((b) => {
          const p = players.find((x) => x.id === b.playerId);
          return (
            <li
              key={b.playerId}
              className={cn(
                "grid grid-cols-[2rem_1fr_auto] items-center gap-2 rounded-xl px-3 py-2",
                b.playerId === me.id ? "bg-amber-300 text-ink" : "bg-black/30",
              )}
            >
              <span className="text-xl font-black tabular-nums">{b.position}º</span>
              <span className="min-w-0 truncate text-base font-black">
                {p && <InlineAvatar player={p} />} {p?.name ?? "Jogador"}
                <span className="block text-xs font-bold opacity-85">
                  {b.rows} linha{b.rows === 1 ? "" : "s"} · {b.columns} coluna{b.columns === 1 ? "" : "s"} · {b.colors} cor
                  {b.colors === 1 ? "" : "es"} · bônus +{b.bonus}
                </span>
              </span>
              <span className="text-2xl font-black tabular-nums">{b.finalScore}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** Read-only boards of the other players. */
export function OthersSheet({
  view,
  meId,
  players,
  onClose,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
  onClose: () => void;
}) {
  const others = view.seats.filter((s) => s.playerId !== meId);
  return (
    <Sheet title="Mesa" onClose={onClose}>
      {others.length === 0 && <p className="text-lg font-bold">Não há outros jogadores.</p>}
      <div className="flex flex-wrap justify-center gap-4">
        {others.map((seat) => {
          const p = players.find((x) => x.id === seat.playerId);
          return (
            <div key={seat.playerId} className="flex flex-col gap-1 rounded-2xl bg-ink-2/85 p-3">
              <div className="flex items-center gap-2 text-base font-black">
                {p && <InlineAvatar player={p} />}
                <span className="truncate">{p?.name ?? "Jogador"}</span>
                {view.turnId === seat.playerId && <span className="rounded-full bg-amber-300 px-2 text-xs text-ink">vez</span>}
                {seat.isStart && <Icon name="flag" label="Começa a rodada" />}
                {seat.removed && <span className="text-xs text-white/85">saiu</span>}
                {seat.autopilot && <Icon name="robot" label="Piloto automático" />}
              </div>
              <BoardView board={seat.board} stone="clamp(12px, 2.6vw, 22px)" />
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
