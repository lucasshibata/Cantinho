"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { InlineAvatar, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { CardView } from "./card-view";
import { PileStack } from "./pile-view";
import { useCountdown } from "./use-countdown";
import { isGameEvent } from "./types";
import type { HostView } from "./types";

function Standings({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const matcherId = view.lastMatch?.playerId;
  return (
    <ul className="flex w-full max-w-[80rem] flex-wrap items-end justify-center gap-[1.25rem]">
      {view.players.map((info) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        const justPlayed = view.phase === "playing" && matcherId === info.playerId;
        return (
          <li
            key={justPlayed ? `${info.playerId}:${view.lastMatch?.seq}` : info.playerId}
            className={cn(
              "flex w-[11rem] flex-col items-center gap-[0.5rem] rounded-2xl bg-ink-2/85 px-[1rem] pb-[0.75rem] pt-[1rem]",
              justPlayed && "animate-pop-in bg-white/20 ring-4",
              info.lockedOut && "bg-rose-600/40",
              view.winnerId === info.playerId && "bg-pop-yellow/30 ring-4 ring-pop-yellow",
            )}
            style={justPlayed ? { boxShadow: `0 0 0 4px ${player.color}` } : undefined}
          >
            <PileStack count={info.cardsLeft} color={player.color} size="md" />
            <div className="mt-[0.25rem] flex w-full items-center gap-[0.5rem]">
              <PlayerAvatar player={player} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[1.1rem] font-bold">
                {player.name}
              </span>
            </div>
            <span className="text-[0.95rem] font-bold text-white/85">
              {info.cardsLeft === 0
                ? "Pilha vazia!"
                : `Faltam ${info.cardsLeft} ${info.cardsLeft === 1 ? "carta" : "cartas"}`}
            </span>
            {info.lockedOut && (
              <span className="text-[0.9rem] font-bold text-rose-200">Errou! Esperando…</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function SymbolMatchHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const left = useCountdown(view.remainingMs, view.phase);
  const winner = view.winnerId ? byId.get(view.winnerId) : undefined;
  const matcher = view.lastMatch ? byId.get(view.lastMatch.playerId) : undefined;

  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    if (event.type === "match") return "card";
    if (event.type === "wrong") return "wrong";
    return "win";
  });

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1.5rem]">
      <div className="text-center text-[1.75rem] font-black text-white/80">
        {view.phase === "ready" && (
          <span className="animate-pulse text-pop-yellow">
            Prepare-se… {left !== null ? Math.ceil(left / 1000) : ""}
          </span>
        )}
        {view.phase === "playing" &&
          (matcher ? (
            <span key={view.lastMatch?.seq} className="animate-pop-in inline-block">
              <InlineAvatar player={matcher} /> {matcher.name} achou! A carta dele desceu.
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

      <div className="relative flex flex-col items-center gap-[0.5rem] rounded-[3rem] border-[0.6rem] border-amber-800 bg-emerald-800 px-[3rem] pb-[2rem] pt-[1rem] shadow-[inset_0_0_3rem_rgb(0_0_0/0.45),0_0.75rem_0_0_rgb(0_0_0/0.35)]">
        <span className="text-[1.25rem] font-black uppercase tracking-[0.4em] text-emerald-200">Mesa</span>
        <CardView
          key={view.lastMatch?.seq ?? 0}
          card={view.center}
          label="Carta da mesa"
          className="animate-card-drop w-[min(38vh,80vw)]"
          style={
            matcher && view.phase === "playing"
              ? { boxShadow: `0 8px 0 0 rgb(0 0 0 / 0.35), 0 0 0 1.4cqw ${matcher.color}` }
              : undefined
          }
        />
      </div>

      <Standings view={view} byId={byId} />
    </div>
  );
}
