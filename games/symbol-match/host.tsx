"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { InlineAvatar, PlayerAvatar, cn } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { SYMBOLS } from "./deck";
import { CardView } from "./card-view";
import { useCountdown } from "./use-countdown";
import type { HostView } from "./types";

function PileBar({ left, total }: { left: number; total: number }) {
  return (
    <div className="h-[0.75rem] w-full overflow-hidden rounded-full bg-white/15">
      <div
        className="h-full rounded-full bg-pop-lime transition-[width] duration-300"
        style={{ width: `${total > 0 ? (left / total) * 100 : 0}%` }}
      />
    </div>
  );
}

function Standings({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const sorted = [...view.players].sort((a, b) => a.cardsLeft - b.cardsLeft);
  return (
    <ul className="grid w-full max-w-[70rem] grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-[1rem]">
      {sorted.map((info) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        return (
          <li
            key={info.playerId}
            className={cn(
              "flex flex-col gap-[0.5rem] rounded-2xl bg-white/10 p-[1rem]",
              info.lockedOut && "bg-rose-600/40",
              view.winnerId === info.playerId && "bg-pop-yellow/30 ring-4 ring-pop-yellow",
            )}
          >
            <div className="flex items-center gap-[0.75rem]">
              <PlayerAvatar player={player} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[1.25rem] font-bold">
                {player.name}
              </span>
              <span className="text-[1.5rem] font-black tabular-nums">{info.cardsLeft}</span>
            </div>
            <PileBar left={info.cardsLeft} total={view.pileSize} />
            {info.lockedOut && (
              <span className="text-[0.9rem] font-bold text-rose-200">Errou! Esperando…</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function SymbolMatchHost({ view, players }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const left = useCountdown(view.remainingMs, view.phase);
  const winner = view.winnerId ? byId.get(view.winnerId) : undefined;
  const matcher = view.lastMatch ? byId.get(view.lastMatch.playerId) : undefined;
  const matchSymbol = view.lastMatch ? SYMBOLS[view.lastMatch.symbol] : undefined;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1.5rem]">
      <div className="text-center text-[1.75rem] font-black text-white/80">
        {view.phase === "ready" && (
          <span className="animate-pulse text-pop-yellow">
            Prepare-se… {left !== null ? Math.ceil(left / 1000) : ""}
          </span>
        )}
        {view.phase === "playing" &&
          (matcher && matchSymbol ? (
            <span key={view.lastMatch?.seq} className="animate-pop-in inline-block">
              <InlineAvatar player={matcher} /> {matcher.name} achou {matchSymbol.emoji}{" "}
              {matchSymbol.name}!
            </span>
          ) : (
            "Ache o desenho igual na carta do meio!"
          ))}
        {view.phase === "final" && (
          <span className="text-[3rem] text-pop-yellow">
            {winner ? `🏆 ${winner.name} esvaziou a pilha!` : "Fim de jogo"}
          </span>
        )}
      </div>

      <CardView
        card={view.center}
        label="Carta do meio"
        highlight={view.lastMatch?.symbol ?? null}
        className="w-[min(42vh,90vw)]"
      />

      <Standings view={view} byId={byId} />
    </div>
  );
}
