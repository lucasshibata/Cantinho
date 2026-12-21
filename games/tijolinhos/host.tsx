"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, useEventSound } from "@party-games/ui";
import { useEffect, useState } from "react";
import { OPENING_MELD_SIZE, TIMER_WARNING_MS } from "./constants";
import { AbsentBanner } from "./host-absent";
import { Final, RoundEnd } from "./host-result";
import { SeatCard } from "./host-seats";
import { TableView } from "./host-table";
import { RulesSheet } from "./rules-sheet";
import { TileBack } from "./tile-view";
import type { HostView, Input, LastAction } from "./types";
import { isGameEvent } from "./types";

/** Remaining ms counted down locally between server syncs. */
function useCountdown(remainingMs: number | null, seq: number | null): number | null {
  const [now, setNow] = useState(() => performance.now());
  const [base, setBase] = useState(() => performance.now());
  useEffect(() => {
    setBase(performance.now());
    setNow(performance.now());
    if (remainingMs === null) return;
    const id = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(id);
  }, [remainingMs, seq]);
  return remainingMs === null ? null : Math.max(0, remainingMs - (now - base));
}

function caption(action: LastAction | null, byId: Map<string, PublicPlayer>): string | null {
  if (!action) return null;
  const name = byId.get(action.playerId)?.name ?? "Jogador";
  switch (action.type) {
    case "played":
      return action.opened
        ? `${name} abriu com ${action.tiles} peças`
        : `${name} jogou ${action.tiles} ${action.tiles === 1 ? "peça" : "peças"}`;
    case "drew":
      return `${name} comprou uma peça`;
    case "passed":
      return `${name} passou`;
    case "penalty":
      return `${name} estourou o tempo e comprou ${action.drawn} ${action.drawn === 1 ? "peça" : "peças"}`;
    case "left":
      return `${name} saiu da partida`;
  }
}

function TurnTimer({ view }: { view: HostView }) {
  const turn = view.turn;
  const left = useCountdown(turn?.remainingMs ?? null, turn?.seq ?? null);
  if (!turn) return null;
  if (left === null || turn.totalMs === null) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-1 text-xl font-bold">
        <Icon name="timer" /> Sem limite
      </span>
    );
  }
  const urgent = left <= TIMER_WARNING_MS;
  const pct = Math.min(100, (left / turn.totalMs) * 100);
  return (
    <span
      className={cn(
        "relative inline-flex min-w-40 items-center justify-center gap-2 overflow-hidden rounded-full px-4 py-1 text-xl font-black tabular-nums",
        urgent ? "bg-red-700 text-white" : "bg-ink-2/85 text-white",
      )}
      role="timer"
    >
      <span
        className={cn("absolute inset-y-0 left-0", urgent ? "bg-red-500" : "bg-white/15")}
        style={{ width: `${pct}%` }}
        aria-hidden="true"
      />
      <span className="relative inline-flex items-center gap-2">
        <Icon name="timer" /> {Math.ceil(left / 1000)} s
      </span>
    </span>
  );
}

function Setup({ view }: { view: HostView }) {
  const { turnSeconds, rounds, botLevel } = view.options;
  const level = { easy: "Fácil", medium: "Médio", hard: "Difícil" }[botLevel];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <h2 className="text-5xl font-black text-white">Tijolinhos</h2>
      <p className="text-3xl font-bold text-amber-300">
        <Icon name="hourglass" /> O VIP está escolhendo as opções no celular…
      </p>
      <div className="flex flex-wrap justify-center gap-3 text-2xl font-bold">
        <span className="rounded-full bg-ink-2/85 px-5 py-2">
          Tempo por vez: {turnSeconds === null ? "sem limite" : `${turnSeconds} s`}
        </span>
        <span className="rounded-full bg-ink-2/85 px-5 py-2">
          {rounds} {rounds === 1 ? "rodada" : "rodadas"}
        </span>
        <span className="rounded-full bg-ink-2/85 px-5 py-2">Bots: {level}</span>
      </div>
    </div>
  );
}

export default function TijolinhosHost({ view, players, sendInput, lastEvent }: HostViewProps<HostView, Input>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    switch (event.type) {
      case "round_start":
        return "start";
      case "turn":
        return "turn";
      case "moved":
        return "tap";
      case "played":
        return event.opened ? "coin" : "card";
      case "drew":
      case "passed":
        return "whoosh";
      case "penalty":
        return "wrong";
      case "hurry":
        return "hit";
      case "round_end":
        return "scoreboard";
      case "game_over":
        return "win";
      default:
        return null;
    }
  });

  const [rulesOpen, setRulesOpen] = useState(false);
  const byId = new Map(players.map((p) => [p.id, p]));

  if (view.phase === "final") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <Final view={view} byId={byId} />
      </div>
    );
  }

  const turnId = view.turn?.playerId ?? null;
  const turnPlayer = turnId ? byId.get(turnId) : undefined;
  const text = caption(view.lastAction, byId);
  const opening = view.turn?.openingReady ?? null;
  const poolEmpty = view.poolCount === 0 && view.phase === "playing";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xl font-black uppercase tracking-wider text-white/90">
        {view.phase !== "setup" && (
          <span className="rounded-full bg-ink-2/85 px-4 py-1">
            Rodada {view.round} / {view.totalRounds}
          </span>
        )}
        {view.phase !== "setup" && (
          <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-1">
            <TileBack size={16} /> Monte {view.poolCount}
          </span>
        )}
        {view.phase === "playing" && turnPlayer && (
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-4 py-1 text-ink" role="status">
            <InlineAvatar player={turnPlayer} /> Vez de {turnPlayer.name}
          </span>
        )}
        {view.phase === "playing" && <TurnTimer view={view} />}
        {opening !== null && (
          <span
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1 tabular-nums",
              opening ? "bg-emerald-600 text-white" : "bg-ink-2/85",
            )}
          >
            {opening ? "Abertura pronta" : `Abertura: falta um conjunto de ${OPENING_MELD_SIZE} só do suporte`}
          </span>
        )}
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-1 uppercase ring-2 ring-white/30 hover:bg-ink-3 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
        >
          <Icon name="question" /> Como jogar
        </button>
      </div>

      {(poolEmpty || text || view.absent) && view.phase === "playing" && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-xl font-bold">
          {text && <span className="rounded-full bg-ink-2/85 px-5 py-1 text-white/90">{text}</span>}
          {poolEmpty && (
            <span className="inline-flex items-center gap-2 rounded-full bg-rose-700 px-5 py-1 text-white" role="status">
              <Icon name="warning" /> Monte vazio: {view.consecutivePasses} {view.consecutivePasses === 1 ? "passe seguido" : "passes seguidos"}
            </span>
          )}
          {view.absent && <AbsentBanner absent={view.absent} />}
        </div>
      )}
      {rulesOpen && <RulesSheet tv onClose={() => setRulesOpen(false)} />}

      {view.phase === "setup" && <Setup view={view} />}
      {view.phase === "playing" && <TableView view={view} />}
      {view.phase === "round_end" && (
        <RoundEnd view={view} byId={byId} onNext={() => sendInput({ type: "next_round" })} />
      )}

      <div className="flex gap-3">
        {view.seats.map((seat) => (
          <SeatCard
            key={seat.playerId}
            seat={seat}
            player={byId.get(seat.playerId)}
            onTurn={view.phase === "playing" && turnId === seat.playerId}
            openingReady={turnId === seat.playerId ? opening : null}
          />
        ))}
      </div>
    </div>
  );
}
