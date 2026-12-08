"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { CardView } from "./card-view";
import { useCountdown } from "./use-countdown";
import { isGameEvent } from "./types";
import type { Input, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function LeaderAvatar({ player }: { player: PublicPlayer | undefined }) {
  return player ? <InlineAvatar player={player} /> : null;
}

export default function SymbolMatchController({
  view,
  me,
  players,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const lastKey = useRef<number | null>(null);
  const lockLeft = useCountdown(view.lockedMs > 0 ? view.lockedMs : null, view.seq);
  const readyLeft = useCountdown(view.remainingMs, view.phase);
  const locked = lockLeft !== null && lockLeft > 0;
  const canPick = view.status === "playing" && !locked && view.myCard !== null;

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event)) return;
    if (event.type === "wrong" && event.playerId === me.id) vibrate([120, 60, 120]);
    if (event.type === "match" && event.playerId === me.id) vibrate(40);
  }, [lastEvent, me.id]);

  const byId = new Map(players.map((p) => [p.id, p]));
  const leader = [...view.opponents].sort((a, b) => a.cardsLeft - b.cardsLeft)[0];
  const winner = view.winnerId ? byId.get(view.winnerId) : undefined;

  let banner: ReactNode = "Ache o desenho igual!";
  if (view.status === "spectator") banner = "Assistindo à partida";
  else if (view.status === "ready") {
    banner = `Prepare-se… ${readyLeft !== null ? Math.ceil(readyLeft / 1000) : ""}`;
  } else if (view.status === "won") banner = "🏆 Você esvaziou a pilha!";
  else if (view.status === "lost")
    banner = (
      <>
        {winner && <InlineAvatar player={winner} />} {winner?.name ?? "Alguém"} venceu
      </>
    );
  else if (locked) banner = "Errou! Espere um instante…";

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-sm font-bold">
        <span style={{ color: me.color }} className="flex items-center gap-1.5 truncate">
          <InlineAvatar player={me} /> {view.cardsLeft} {view.cardsLeft === 1 ? "carta" : "cartas"}
        </span>
        {leader && (
          <span className="flex items-center gap-1.5 truncate text-white/60">
            <LeaderAvatar player={byId.get(leader.playerId)} /> {leader.cardsLeft}
          </span>
        )}
      </div>

      <p
        aria-live="polite"
        className={cn(
          "text-center text-xl font-black",
          locked ? "text-rose-300" : view.status === "won" ? "text-pop-yellow" : "text-white",
        )}
      >
        {banner}
      </p>

      <div className="flex min-h-0 flex-[2] items-center justify-center [container-type:size]">
        <CardView
          card={view.center}
          label="Carta do meio"
          highlight={view.lastMatch?.symbol ?? null}
          style={{ width: "min(100cqw, 100cqh)" }}
        />
      </div>

      <div className="flex min-h-0 flex-[3] items-center justify-center [container-type:size]">
        <CardView
          card={view.myCard}
          label="Sua carta"
          disabled={!canPick}
          onPick={(symbol) => {
            if (!canPick) return;
            sendInput({ type: "pick", symbol, seq: view.seq });
          }}
          className={cn("transition-opacity", !canPick && "opacity-60")}
          style={{
            width: "min(100cqw, 100cqh)",
            ...(locked ? { backgroundColor: "#fecdd3", boxShadow: "0 0 0 1.5cqw #f43f5e" } : {}),
          }}
        />
      </div>
    </div>
  );
}
