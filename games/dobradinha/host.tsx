"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { useEffect, useState } from "react";
import { CardView } from "./card-view";
import { Final, RoundEnd } from "./host-result";
import { Seat } from "./host-seats";
import type { HostView, PlayRecord } from "./types";
import { isGameEvent } from "./types";

const KEYFRAMES = `
@keyframes dob-boom { 0% { transform: scale(0.3) rotate(-8deg); opacity: 0 }
  25% { transform: scale(1.25) rotate(3deg); opacity: 1 }
  60% { transform: scale(1) rotate(-2deg); opacity: 1 }
  100% { transform: scale(1.1) rotate(0); opacity: 0 } }
@keyframes dob-land { 0% { transform: translateY(-60px) scale(1.2); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes dob-value { 0% { transform: scale(1.5) } 100% { transform: scale(1) } }
.dob-boom { animation: dob-boom 1.8s ease-out forwards }
.dob-land { animation: dob-land 0.35s ease-out }
.dob-value { animation: dob-value 0.4s ease-out }
@media (prefers-reduced-motion: reduce) {
  .dob-boom { animation: none; opacity: 1 }
  .dob-land, .dob-value { animation: none }
}
`;

function useDoubledFlash(lastEvent: HostViewProps<HostView>["lastEvent"]): boolean {
  const [on, setOn] = useState(false);
  const key = lastEvent?.key ?? null;
  const event = lastEvent?.event;
  useEffect(() => {
    if (key === null || !isGameEvent(event) || event.type !== "played" || !event.play.doubled) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), 1800);
    return () => clearTimeout(t);
  }, [key, event]);
  return on;
}

function PlayGroup({ play, byId, top }: { play: PlayRecord; byId: Map<string, PublicPlayer>; top: boolean }) {
  const player = byId.get(play.playerId);
  return (
    <div className={cn("flex flex-col items-center gap-1", top && "dob-land")}>
      <div className="flex -space-x-8">
        {play.cards.map((c) => (
          <CardView key={c.id} card={c} size="md" />
        ))}
      </div>
      {play.wildValue !== null && (
        <span className="rounded-full bg-violet-300 px-2 text-sm font-black text-violet-950">vale {play.wildValue}</span>
      )}
      <span className="inline-flex items-center gap-1 text-sm font-bold text-white">
        {player && <InlineAvatar player={player} />} {player?.name}
      </span>
    </div>
  );
}

function Center({ view, byId, flash }: { view: HostView; byId: Map<string, PublicPlayer>; flash: boolean }) {
  const last = view.climb[view.climb.length - 1];
  const recent = view.climb.slice(-5);
  return (
    <div className="relative flex flex-col items-center gap-3">
      <div className="text-xl font-black uppercase tracking-widest text-white/85">Valor em jogo</div>
      <div
        key={view.currentValue}
        className="dob-value rounded-[3rem] bg-ink-2/85 px-16 py-2 text-[11rem] font-black leading-none tabular-nums text-amber-300 ring-4 ring-white/30"
        aria-live="polite"
      >
        {view.currentValue > 0 ? view.currentValue : "—"}
      </div>
      {flash && (
        <div
          className="dob-boom pointer-events-none absolute left-1/2 top-1/3 z-10 -translate-x-1/2 rounded-3xl bg-rose-500 px-10 py-4 text-8xl font-black uppercase text-white ring-8 ring-white"
          role="status"
        >
          Dobrou!
        </div>
      )}
      <div className="flex min-h-40 items-end gap-6">
        {recent.length === 0 ? (
          <span className="text-2xl font-bold text-white/85">Quem está na vez abre a subida</span>
        ) : (
          recent.map((p, i) => <PlayGroup key={`${view.climb.length - recent.length + i}`} play={p} byId={byId} top={p === last} />)
        )}
      </div>
      <div className="flex items-center gap-6 text-xl font-bold text-white">
        <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-2">
          <Icon name="cards" /> Baralho: {view.drawCount}
        </span>
        {view.showDirection && (
          <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-2">
            <Icon name="back" className={view.direction === "cw" ? "-scale-x-100" : ""} />
            {view.direction === "cw" ? "Sentido horário" : "Sentido anti-horário"}
          </span>
        )}
      </div>
    </div>
  );
}

function Setup({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  void byId;
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <h2 className="text-5xl font-black text-white">O VIP está escolhendo as opções</h2>
      <ul className="flex flex-col gap-3 text-3xl font-bold text-white">
        <li className="rounded-2xl bg-ink-2/85 px-6 py-3">
          <Icon name={view.options.autoDraw ? "checkCircle" : "cross"} /> Compra automática:{" "}
          {view.options.autoDraw ? "ligada" : "desligada"}
        </li>
        <li className="rounded-2xl bg-ink-2/85 px-6 py-3">
          <Icon name={view.options.longMatch ? "checkCircle" : "cross"} /> Partida longa:{" "}
          {view.options.longMatch ? "ligada" : "desligada"}
        </li>
      </ul>
    </div>
  );
}

export default function DobradinhaHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    switch (event.type) {
      case "round_start":
        return "start";
      case "played":
        return event.play.doubled ? "strike" : event.play.special ? "whoosh" : "card";
      case "pile_taken":
        return "hit";
      case "drew":
        return "tap";
      case "forgot":
        return "wrong";
      case "turn":
        return "turn";
      case "round_end":
        return "scoreboard";
      case "game_over":
        return "win";
      default:
        return null;
    }
  });
  const flash = useDoubledFlash(lastEvent);
  const byId = new Map(players.map((p) => [p.id, p]));
  const waiting = view.waitingForId ? byId.get(view.waitingForId) : undefined;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 py-4">
      <style>{KEYFRAMES}</style>
      {view.phase !== "setup" && view.phase !== "final" && (
        <div className="text-2xl font-black uppercase tracking-widest text-white/85">
          Rodada {view.round} de {view.totalRounds}
        </div>
      )}
      {waiting && (
        <div className="rounded-2xl bg-amber-300 px-6 py-3 text-3xl font-black text-ink" role="status">
          <Icon name="hourglass" /> Aguardando {waiting.name}…
        </div>
      )}
      {view.phase === "setup" && <Setup view={view} byId={byId} />}
      {view.phase === "playing" && <Center view={view} byId={byId} flash={flash} />}
      {view.phase === "round_end" && <RoundEnd view={view} byId={byId} />}
      {view.phase === "final" && <Final view={view} byId={byId} />}
      {view.phase !== "final" && view.phase !== "round_end" && (
        <div className="flex flex-wrap items-stretch justify-center gap-4">
          {view.seats.map((seat) => (
            <Seat key={seat.playerId} seat={seat} player={byId.get(seat.playerId)} />
          ))}
        </div>
      )}
    </div>
  );
}
