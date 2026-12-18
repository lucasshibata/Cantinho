"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { useState, type CSSProperties } from "react";
import { CALEIDOSCOPIO_CSS } from "./board-view";
import { AbsentBanner } from "./host-absent";
import { replaySeat, useTilingStep } from "./host-replay";
import { Final } from "./host-result";
import { SeatCard } from "./host-seats";
import { PilesView } from "./piles-view";
import { RulesSheet } from "./rules-sheet";
import { COLOR_LABEL } from "./stone-view";
import type { Color, HostView, SeatView } from "./types";
import { isGameEvent } from "./types";

/** Seats in the top row and the bottom row (2 seats: side by side, one row). */
function splitRows(seats: SeatView[]): [SeatView[], SeatView[]] {
  if (seats.length <= 2) return [seats, []];
  const top = Math.ceil(seats.length / 2);
  return [seats.slice(0, top), seats.slice(top)];
}

/**
 * Stone size from the screen: a board is ~11.4 stones wide and ~9.4 tall with its title; the
 * piles band takes ~3 stones. Two rows of boards need ~24 units of height, one row ~14.
 */
function sizeVars(top: number, bottom: number, piles: number): CSSProperties {
  const heightUnits = bottom > 0 ? 24 : 14;
  const widthUnits = Math.max(top, bottom) * 12 + 2;
  return {
    "--stone": `min(calc((100dvh - 9rem) / ${heightUnits}), calc((100vw - 4rem) / ${widthUnits}), 56px)`,
    "--pstone": `min(var(--stone), calc((100vw - 4rem) / ${piles * 2.7 + 9}))`,
  } as CSSProperties;
}

export default function CaleidoscopioHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    switch (event.type) {
      case "round_start":
        return "start";
      case "took":
        return event.toFloor > 0 || event.tookMarker ? "hit" : "card";
      case "turn":
        return "turn";
      case "tiling":
        return "coin";
      case "game_over":
        return "win";
      default:
        return null;
    }
  });

  const [rulesOpen, setRulesOpen] = useState(false);
  const byId = new Map(players.map((p) => [p.id, p]));
  const step = useTilingStep(view);
  const tiling = view.phase === "tiling";

  if (view.phase === "final") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <Final view={view} byId={byId} />
      </div>
    );
  }

  const [top, bottom] = splitRows(view.seats);
  const turnPlayer = view.turnId ? byId.get(view.turnId) : undefined;
  const focusPlayer = view.focus ? byId.get(view.focus.playerId) : undefined;
  const eyeing = view.focus && view.focus.color !== null && view.focus.source !== null ? view.focus : null;

  const renderSeat = (seat: SeatView) => {
    const line = view.lastTiling?.lines.find((l) => l.playerId === seat.playerId);
    return (
      <SeatCard
        key={seat.playerId}
        seat={seat}
        player={byId.get(seat.playerId)}
        display={replaySeat(seat, line, tiling, step)}
        onTurn={view.phase === "playing" && view.turnId === seat.playerId}
        tiling={tiling}
      />
    );
  };

  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-[calc(var(--stone)*0.4)] py-2"
      style={sizeVars(top.length, bottom.length, view.factories.length)}
    >
      <style>{CALEIDOSCOPIO_CSS}</style>

      <div
        className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 font-black uppercase tracking-wider text-white/90"
        style={{ fontSize: "calc(var(--stone) * 0.55)" }}
      >
        <span>Rodada {view.round}</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-3">
          <Icon name="backpack" /> Saco {view.bagCount}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-3">
          <Icon name="layers" /> Descarte {view.discardCount}
        </span>
        {view.phase === "playing" && turnPlayer && (
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-4 text-ink" role="status">
            <InlineAvatar player={turnPlayer} /> Vez de {turnPlayer.name}
          </span>
        )}
        {tiling && <span className="rounded-full bg-violet-500 px-4 text-white">Encaixando os vidros…</span>}
        {tiling && view.endTriggered && (
          <span className="rounded-full bg-rose-600 px-4 text-white" role="status">
            <Icon name="flag" /> Última rodada! Fim de jogo
          </span>
        )}
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-3 uppercase ring-2 ring-white/30 hover:bg-ink-3 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
        >
          <Icon name="question" /> Como jogar
        </button>
      </div>
      {view.absent && <AbsentBanner absent={view.absent} />}
      {rulesOpen && <RulesSheet tv onClose={() => setRulesOpen(false)} />}

      <div className="flex flex-wrap items-start justify-center" style={{ gap: "calc(var(--stone) * 0.5)" }}>
        {top.map(renderSeat)}
      </div>

      <div
        className={cn(
          "flex w-full flex-col items-center",
          view.phase !== "playing" && "opacity-70",
        )}
        style={{ gap: "calc(var(--stone) * 0.15)" }}
      >
        <PilesView
          factories={view.factories}
          center={view.center}
          markerInCenter={view.markerInCenter}
          focus={view.phase === "playing" ? eyeing : null}
          focusBadge={focusPlayer ? <InlineAvatar player={focusPlayer} /> : null}
          nowrap
        />
        {view.phase === "playing" && focusPlayer && eyeing && (
          <span className="font-bold text-white/90" style={{ fontSize: "calc(var(--stone) * 0.45)" }}>
            {focusPlayer.name} está de olho em {COLOR_LABEL[eyeing.color as Color]}…
          </span>
        )}
      </div>

      {bottom.length > 0 && (
        <div className="flex flex-wrap items-start justify-center" style={{ gap: "calc(var(--stone) * 0.5)" }}>
          {bottom.map(renderSeat)}
        </div>
      )}
    </div>
  );
}
