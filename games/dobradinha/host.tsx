"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CardView, FORGOTTEN_CARD_URL } from "./card-view";
import { AbsentBanner } from "./host-absent";
import { Final, RoundEnd } from "./host-result";
import { PixelNumber } from "./pixel-number";
import { Seat } from "./host-seats";
import type { HostView, PlayRecord } from "./types";
import { isGameEvent } from "./types";

const ART = "/dobradinha";

const KEYFRAMES = `
@keyframes dob-boom { 0% { transform: scale(0.3) rotate(-8deg); opacity: 0 }
  20% { transform: scale(1.15) rotate(3deg); opacity: 1 }
  45% { transform: scale(1) rotate(-2deg); opacity: 1 }
  85% { transform: scale(1) rotate(0); opacity: 1 }
  100% { transform: scale(1.05); opacity: 0 } }
@keyframes dob-land { 0% { transform: translateY(-60px) scale(1.2); opacity: 0 } 100% { transform: none; opacity: 1 } }
@keyframes dob-value { 0% { transform: scale(1.5) } 100% { transform: scale(1) } }
@keyframes dob-hop { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
.dob-boom { animation: dob-boom 2.2s ease-out forwards }
.dob-land { animation: dob-land 0.35s ease-out }
.dob-value { animation: dob-value 0.4s ease-out }
.dob-hop { animation: dob-hop 0.6s ease-in-out infinite }
/* The felt table is a 9-slice: the round ends keep their shape, the middle stretches. */
.dob-table { border-style: solid; border-width: 3rem 5.5rem; border-image: url(${ART}/mesa.webp) 40 76 fill / 3rem 5.5rem stretch; }
@media (prefers-reduced-motion: reduce) {
  .dob-boom { animation: none; opacity: 1 }
  .dob-land, .dob-value, .dob-hop { animation: none }
}
`;

type Flash =
  | { kind: "doubled"; key: number; value: number }
  | { kind: "pile"; key: number; playerId: string; count: number }
  | { kind: "forgot"; key: number; playerId: string };

const FLASH_MS = 2_200;

/**
 * Big moments on the table, read from view changes (not from events: several events arrive in one
 * burst and only the last one would be seen). Doubled > pile taken > forgot.
 */
function useTableFlash(view: HostView): Flash | null {
  const [flash, setFlash] = useState<Flash | null>(null);
  const prev = useRef<HostView | null>(null);
  const prevKey = useRef(0);
  useEffect(() => {
    const before = prev.current;
    prev.current = view;
    if (!before || before.round !== view.round || view.phase !== "playing") return;
    const key = (prevKey.current += 1);
    let next: Flash | null = null;
    const last = view.climb[view.climb.length - 1];
    const grew = view.climb.length > before.climb.length;
    const pileGain = view.seats
      .map((s) => ({ id: s.playerId, gain: s.pileCount - (before.seats.find((b) => b.playerId === s.playerId)?.pileCount ?? s.pileCount) }))
      .find((s) => s.gain > 0);
    const holder = view.seats.find((s) => s.hasForgotten)?.playerId ?? null;
    const holderBefore = before.seats.find((s) => s.hasForgotten)?.playerId ?? null;
    if (grew && last?.doubled) next = { kind: "doubled", key, value: last.resultValue };
    else if (pileGain) next = { kind: "pile", key, playerId: pileGain.id, count: pileGain.gain };
    else if (holder && holder !== holderBefore) next = { kind: "forgot", key, playerId: holder };
    if (next) setFlash(next);
  }, [view]);
  // Own timer per flash: later syncs (the turn passing) must not cancel it.
  const flashKey = flash?.key ?? null;
  useEffect(() => {
    if (flashKey === null) return;
    const t = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(t);
  }, [flashKey]);
  return flash;
}

/**
 * Fixed frame over the screen that clips what it holds: the pop-in animation scales the content up
 * to 115%, and scaling a screen-sized box used to push the page past the viewport for a moment
 * (scrollbars blinking). Only the content inside animates; the frame never changes size.
 */
function FlashFrame({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden" role="status">
      {children}
    </div>
  );
}

function FlashOverlay({ flash, byId }: { flash: Flash; byId: Map<string, PublicPlayer> }) {
  if (flash.kind === "doubled") {
    return (
      <FlashFrame>
      <div key={flash.key} className="dob-boom flex items-center justify-center gap-4">
        {/* The word must fit inside the cream core of the burst (roughly the middle half of the
            art): dark violet on cream reads at a distance; red on the red spikes did not. */}
        <div className="relative flex aspect-[241/224] w-[32rem] items-center justify-center">
          <img src={`${ART}/explosao.webp`} alt="" className="absolute inset-0 h-full w-full" />
          <span className="relative -rotate-6 font-pixel text-[2rem] font-normal uppercase text-violet-950">
            Dobrou!
          </span>
        </div>
        <img src={`${ART}/bobo-comemora.webp`} alt="" className="dob-hop h-72" />
      </div>
      </FlashFrame>
    );
  }
  const name = byId.get(flash.playerId)?.name ?? "Alguém";
  const pile = flash.kind === "pile";
  return (
    <FlashFrame>
      <div key={flash.key} className="dob-boom flex items-center gap-6 rounded-[2.5rem] bg-ink-2/95 px-10 py-6 ring-4 ring-white/40">
        {pile ? (
          <img src={`${ART}/bobo-pilha.webp`} alt="" className="h-56" />
        ) : (
          <img src={FORGOTTEN_CARD_URL} alt="" className="h-60 -rotate-6" />
        )}
        <div className="flex max-w-xl flex-col gap-2 text-white">
          <span className="text-5xl font-black leading-tight">
            {pile ? `${name} pegou a pilha!` : `${name} esqueceu de comprar!`}
          </span>
          <span className="text-3xl font-bold text-amber-300">
            {pile
              ? `+${flash.count} ${flash.count === 1 ? "carta" : "cartas"} contra`
              : "Ops! Esqueci! (-1 ponto se ficar com ela)"}
          </span>
        </div>
      </div>
    </FlashFrame>
  );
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
      <span className="inline-flex items-center gap-1 text-sm font-bold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
        {player && <InlineAvatar player={player} />} {player?.name}
      </span>
    </div>
  );
}

/** Marquee plaque with the value in play (its dark inner area holds the number). */
function ValuePlaque({ value }: { value: number }) {
  return (
    <div className="relative flex aspect-[264/182] w-full flex-col items-center justify-center">
      <img src={`${ART}/placa.webp`} alt="" className="absolute inset-0 h-full w-full" />
      <span className="relative text-sm font-black uppercase tracking-widest text-white/85">Valor em jogo</span>
      <span key={value} className="dob-value relative mt-1 flex h-24 items-center text-amber-300" aria-live="polite">
        {value > 0 ? (
          <>
            <span className="sr-only">{value}</span>
            <PixelNumber value={value} height={value >= 100 ? "4.5rem" : "5.5rem"} />
          </>
        ) : (
          <span className="text-7xl font-black">—</span>
        )}
      </span>
    </div>
  );
}

/** Left column while playing: round, value in play, deck and direction. */
function SidePanel({ view, waiting }: { view: HostView; waiting: PublicPlayer | undefined }) {
  return (
    <aside className="flex w-[22rem] shrink-0 flex-col items-stretch gap-4">
      <div className="text-center text-2xl font-black uppercase tracking-widest text-white/85">
        Rodada {view.round} de {view.totalRounds}
      </div>
      <ValuePlaque value={view.currentValue} />
      <div className="flex flex-col gap-3 text-xl font-bold text-white">
        <span className="inline-flex items-center gap-3 rounded-full bg-ink-2/85 py-1 pl-2 pr-5">
          <img src={`${ART}/monte.webp`} alt="" className="h-10" /> Baralho: {view.drawCount}
        </span>
        {view.showDirection && (
          <span className="inline-flex items-center gap-3 rounded-full bg-ink-2/85 py-1 pl-2 pr-5">
            <img
              src={`${ART}/sentido.webp`}
              alt=""
              className={cn("h-10 transition-transform", view.direction === "ccw" && "-scale-x-100")}
            />
            {view.direction === "cw" ? "Sentido horário" : "Sentido anti-horário"}
          </span>
        )}
      </div>
      {view.absent ? (
        <AbsentBanner absent={view.absent} />
      ) : (
        waiting && (
          <div className="rounded-2xl bg-amber-300 px-4 py-3 text-center text-2xl font-black text-ink" role="status">
            <Icon name="hourglass" /> Aguardando {waiting.name}…
          </div>
        )
      )}
    </aside>
  );
}

/*
 * Seats sit on an ellipse around the felt table, in seat order (the turn order, clockwise),
 * starting at the bottom. Radii and table size are % of the arena (a 16:10 box sized by the screen
 * height). The table leaves room for the 4 most recent plays.
 */
const SEAT_RX = 41;
const SEAT_RY = 38;

function seatSpot(index: number, count: number): { left: string; top: string } {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count);
  return {
    left: `${50 + SEAT_RX * Math.cos(angle)}%`,
    top: `${50 + SEAT_RY * Math.sin(angle)}%`,
  };
}

function Arena({ view, byId, leaders }: { view: HostView; byId: Map<string, PublicPlayer>; leaders: Set<string> }) {
  const last = view.climb[view.climb.length - 1];
  const recent = view.climb.slice(-4);
  return (
    <div className="relative aspect-[16/10] h-[min(46rem,calc(100dvh-10rem))]">
      <div className="dob-table absolute left-1/2 top-1/2 flex h-[50%] w-[60%] -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-3">
        {recent.length === 0 ? (
          <span className="text-center text-2xl font-bold text-white">Quem está na vez abre a subida</span>
        ) : (
          recent.map((p, i) => <PlayGroup key={`${view.climb.length - recent.length + i}`} play={p} byId={byId} top={p === last} />)
        )}
      </div>
      {view.seats.map((seat, i) => (
        <div key={seat.playerId} className="absolute -translate-x-1/2 -translate-y-1/2" style={seatSpot(i, view.seats.length)}>
          <Seat seat={seat} player={byId.get(seat.playerId)} leader={leaders.has(seat.playerId)} />
        </div>
      ))}
    </div>
  );
}

function Setup({ view }: { view: HostView }) {
  return (
    <div className="flex items-center gap-8">
      <img src={`${ART}/bobo-acena.webp`} alt="" className="dob-hop h-72" />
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
    </div>
  );
}

/** Seats with the most points (none while everyone is at 0). */
function leaderIds(view: HostView): Set<string> {
  const active = view.seats.filter((s) => !s.removed);
  const best = Math.max(0, ...active.map((s) => s.points));
  return new Set(best > 0 ? active.filter((s) => s.points === best).map((s) => s.playerId) : []);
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
  const flash = useTableFlash(view);
  const byId = new Map(players.map((p) => [p.id, p]));
  const waiting = view.waitingForId ? byId.get(view.waitingForId) : undefined;
  const leaders = leaderIds(view);

  if (view.phase === "playing") {
    return (
      <div className="relative flex flex-1 items-center justify-center gap-8 py-4">
        <style>{KEYFRAMES}</style>
        <SidePanel view={view} waiting={waiting} />
        <Arena view={view} byId={byId} leaders={leaders} />
        {flash && <FlashOverlay flash={flash} byId={byId} />}
      </div>
    );
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center gap-6 py-4">
      <style>{KEYFRAMES}</style>
      {view.phase === "round_end" && (
        <div className="text-2xl font-black uppercase tracking-widest text-white/85">
          Rodada {view.round} de {view.totalRounds}
        </div>
      )}
      {waiting && (
        <div className="rounded-2xl bg-amber-300 px-6 py-3 text-3xl font-black text-ink" role="status">
          <Icon name="hourglass" /> Aguardando {waiting.name}…
        </div>
      )}
      {view.phase === "setup" && <Setup view={view} />}
      {view.phase === "round_end" && <RoundEnd view={view} byId={byId} />}
      {view.phase === "final" && <Final view={view} byId={byId} />}
      {view.phase === "setup" && (
        <div className="flex flex-wrap items-stretch justify-center gap-4">
          {view.seats.map((seat) => (
            <Seat key={seat.playerId} seat={seat} player={byId.get(seat.playerId)} leader={leaders.has(seat.playerId)} />
          ))}
        </div>
      )}
    </div>
  );
}
