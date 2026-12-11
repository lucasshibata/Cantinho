"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn, playCue, useEventSound } from "@party-games/ui";
import { CardView } from "./card-view";
import { PileStack } from "./pile-view";
import { useCountdown } from "./use-countdown";
import { isGameEvent } from "./types";
import type { Input, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function Piles({
  view,
  me,
  byId,
}: {
  view: PlayerView;
  me: PublicPlayer;
  byId: Map<string, PublicPlayer>;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="flex items-end gap-2 pl-1 pt-2">
        <PileStack count={view.cardsLeft} color={me.color} size="sm" />
        <span className="pb-0.5 text-sm font-black leading-tight" style={{ color: me.color }}>
          {view.cardsLeft === 0
            ? "Pilha vazia!"
            : `Faltam ${view.cardsLeft} ${view.cardsLeft === 1 ? "carta" : "cartas"}`}
        </span>
      </div>
      <ul className="flex min-w-0 items-end gap-3 overflow-x-auto px-1.5 pb-1 pt-2">
        {view.opponents.map((opponent) => {
          const player = byId.get(opponent.playerId);
          return (
            <li
              key={opponent.playerId}
              className="flex shrink-0 flex-col items-center gap-0.5 text-xs font-bold text-white/85"
            >
              <PileStack count={opponent.cardsLeft} color={player?.color} size="sm" />
              {player && <InlineAvatar player={player} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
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

  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    if (event.type === "match") return event.playerId === me.id ? "match" : "card";
    if (event.type === "wrong") return event.playerId === me.id ? "wrong" : null;
    return event.winnerId === me.id ? "win" : "lose";
  });

  const byId = new Map(players.map((p) => [p.id, p]));
  const winner = view.winnerId ? byId.get(view.winnerId) : undefined;
  const matcher = view.lastMatch ? byId.get(view.lastMatch.playerId) : undefined;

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
  else if (matcher) {
    banner =
      matcher.id === me.id ? (
        "Você achou! Sua carta desceu."
      ) : (
        <>
          <InlineAvatar player={matcher} /> {matcher.name} achou! A carta dele desceu.
        </>
      );
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-2">
      <Piles view={view} me={me} byId={byId} />

      <p
        aria-live="polite"
        className={cn(
          "text-center text-lg font-black",
          locked ? "text-rose-300" : view.status === "won" ? "text-pop-yellow" : "text-white",
        )}
      >
        {banner}
      </p>

      <div className="flex min-h-0 flex-[2] flex-col items-center gap-1 rounded-3xl border-4 border-amber-800 bg-emerald-800 p-2 shadow-[inset_0_0_1.5rem_rgb(0_0_0/0.45)]">
        <span className="text-[0.7rem] font-black uppercase tracking-[0.35em] text-emerald-200">Mesa</span>
        <div className="flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
          <CardView
            key={view.seq}
            card={view.center}
            label="Carta da mesa"
            className="animate-card-drop"
            style={{
              width: "min(100cqw, 100cqh)",
              ...(matcher && view.status === "playing"
                ? { boxShadow: `0 8px 0 0 rgb(0 0 0 / 0.35), 0 0 0 1.4cqw ${matcher.color}` }
                : {}),
            }}
          />
        </div>
      </div>

      <p className="text-center text-[0.7rem] font-black uppercase tracking-[0.35em] text-white/80">Sua carta</p>
      <div className="flex min-h-0 flex-[3] items-center justify-center [container-type:size]">
        <CardView
          card={view.myCard}
          label="Sua carta"
          disabled={!canPick}
          onPick={(symbol) => {
            if (!canPick) return;
            playCue("tap");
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
