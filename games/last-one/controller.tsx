"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardView } from "./card-view";
import { MAX_MISSED_TURNS } from "./constants";
import { Actions } from "./controller-actions";
import { Hand } from "./controller-hand";
import { Result } from "./controller-result";
import { Setup } from "./controller-setup";
import { RulesSheet } from "./rules-sheet";
import { describeEvent } from "./text";
import { COLOR_THEME, ColorShape } from "./theme";
import { TurnClock } from "./turn-clock";
import { isGameEvent, type Input, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

/**
 * Everybody in seat order, me included, always in one row (8 fit in 320 px): cards left, "Last!",
 * points and whose turn it is. The names are on the TV.
 */
function Seats({ view, players }: { view: PlayerView; players: readonly PublicPlayer[] }) {
  return (
    <ul className="flex shrink-0 gap-1" aria-label="Jogadores">
      {view.seats
        .filter((s) => !s.removed)
        .map((seat) => {
          const player = players.find((p) => p.id === seat.playerId);
          return (
            <li
              key={seat.playerId}
              aria-label={`${player?.name ?? "Jogador"}: ${seat.cardCount} cartas${seat.called ? ", avisou Last!" : ""}`}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center rounded-xl pb-0.5 pt-1.5 text-xl font-black leading-tight tabular-nums",
                seat.isTurn ? "bg-pop-yellow text-ink" : "bg-ink-3",
                player && !player.connected && "opacity-50",
              )}
            >
              {player && <InlineAvatar player={player} className="text-lg" />}
              {seat.cardCount}
              {view.options.mode === "points" && <span className="text-sm leading-none">{seat.points}p</span>}
              {seat.called && (
                <span className="absolute -top-1.5 rounded-full bg-rose-600 px-1 text-sm leading-tight text-white">Last!</span>
              )}
            </li>
          );
        })}
    </ul>
  );
}

function Table({ view, log }: { view: PlayerView; log: string | null }) {
  const theme = COLOR_THEME[view.activeColor];
  return (
    <section
      aria-label="Mesa"
      className="flex shrink-0 items-center gap-3 rounded-2xl px-2 py-1.5"
      style={{ background: theme.fill, color: theme.ink }}
    >
      {view.top && <CardView card={view.top} width="3rem" chosen={view.activeColor} />}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="flex items-center gap-2 text-xl font-black">
          <span className="min-w-0 truncate">
            <ColorShape color={view.activeColor} /> {theme.name}
          </span>
          {view.pending && (
            <span className="rounded-full bg-rose-700 px-2 text-white ring-2 ring-white">+{view.pending.count}</span>
          )}
          <span className="ml-auto shrink-0 text-base" aria-label={`Monte: ${view.drawCount} cartas`}>
            <Icon name="layers" /> {view.drawCount}
          </span>
          <Icon
            name="reroll"
            label={view.direction === 1 ? "Sentido horário" : "Sentido anti-horário"}
            className={cn("transition-transform", view.direction === -1 && "-scale-x-100")}
          />
        </p>
        {/* Two lines always, so the hand below never jumps. */}
        <p className="line-clamp-2 min-h-[2.5em] text-base" aria-live="polite">
          {log}
        </p>
      </div>
    </section>
  );
}

function Playing({ view, me, players, sendInput, onHelp }: Omit<Props, "lastEvent"> & { onHelp: () => void }) {
  const [picked, setPicked] = useState<{ seq: number; id: string } | null>(null);
  const nameOf = (id: string) => (id === me.id ? "Você" : (players.find((p) => p.id === id)?.name ?? "Jogador"));
  const pickedId = picked?.seq === view.turnSeq ? picked.id : null;
  const selected = view.hand.find((c) => c.id === pickedId && view.playableIds.includes(c.id)) ?? null;
  const logText = view.log.map((l) => describeEvent(l.event, nameOf)).filter((t) => t !== null);
  const status = view.spectator
    ? `Assistindo: vez de ${nameOf(view.turnId ?? "")}`
    : view.myTurn
      ? view.drawnId
        ? "Comprou! Jogue ou passe"
        : view.pending
          ? "Responda ou compre!"
          : "Sua vez!"
      : `Vez de ${nameOf(view.turnId ?? "")}`;
  return (
    <>
      <div className={cn("flex shrink-0 items-center gap-2 rounded-2xl py-1 pl-3 pr-1", view.myTurn ? "bg-pop-yellow text-ink" : "bg-ink-3")}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-black leading-tight" role="status">
            {status}
          </p>
          <TurnClock remainingMs={view.turnRemainingMs} turnSeq={view.turnSeq} onYellow={view.myTurn} className="text-lg" />
        </div>
        <button type="button" aria-label="Como jogar" onClick={onHelp} className="grid size-11 shrink-0 place-items-center text-2xl">
          <Icon name="question" />
        </button>
      </div>
      <Seats view={view} players={players} />
      <Table view={view} log={logText.slice(-2).join(". ") || null} />
      {!view.spectator && (
        <>
          <Hand
            view={view}
            selectedId={selected?.id ?? null}
            onSelect={(id) => setPicked(id === null ? null : { seq: view.turnSeq, id })}
          />
          <Actions view={view} selected={selected} sendInput={sendInput} />
        </>
      )}
    </>
  );
}

export default function LastOneController({ view, me, players, sendInput, lastEvent }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);

  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (view.myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = view.myTurn;
  }, [view.myTurn]);

  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejected = event?.type === "rejected" && event.playerId === me.id && lastEvent?.key !== dismissedKey;
  const toastKey = lastEvent?.key ?? 0;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);
  const closeRules = useCallback(() => setRulesOpen(false), []);

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 text-white">
      {/* Flat backdrop over the forest photo, right above `body::before`. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-ink-2" style={{ zIndex: -1 }} />
      {/* While playing, the turn bar carries the help button: every pixel goes to the hand. */}
      {view.phase !== "playing" && (
        <header className="flex shrink-0 items-center justify-between gap-2">
          <p className="truncate text-lg font-black leading-none">Last One</p>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="min-h-9 shrink-0 rounded-full bg-ink-3 px-3 text-base font-black ring-2 ring-white/30"
          >
            <Icon name="question" /> Como jogar
          </button>
        </header>
      )}

      {view.removed && (
        <p className="rounded-2xl bg-rose-700 px-3 py-2 text-center text-lg font-black leading-tight">
          Você saiu desta partida por perder {MAX_MISSED_TURNS} turnos seguidos.
        </p>
      )}
      {view.phase === "setup" && <Setup view={view} sendInput={sendInput} />}
      {view.phase === "playing" && <Playing view={view} me={me} players={players} sendInput={sendInput} onHelp={() => setRulesOpen(true)} />}
      {(view.phase === "round_end" || view.phase === "final") && (
        <Result view={view} meId={me.id} players={players} sendInput={sendInput} />
      )}

      {rulesOpen && <RulesSheet options={view.options} onClose={closeRules} />}
      <Toast toastKey={toastKey} message={rejected && event.type === "rejected" ? event.message : null} onDismiss={dismiss} />
    </div>
  );
}
