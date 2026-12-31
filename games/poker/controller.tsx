"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Actions } from "./controller-actions";
import { ConfirmDialog } from "./controller-confirm";
import { Final } from "./controller-final";
import { confirmationFor, type Confirmation } from "./controller-logic";
import { TableMenu } from "./controller-menu";
import { PeekCards } from "./controller-peek";
import { Setup } from "./controller-setup";
import { Board, MyChips, TurnStrip } from "./controller-table";
import { RankingSheet } from "./ranking-sheet";
import { isGameEvent, type Action, type Input, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

/** After this, a message that changed nothing (lost) may be sent again. */
const RESEND_MS = 2_000;
/** Turn buttons just appeared: a tap that was already on the way is ignored. */
const ARM_MS = 350;

function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

/** Sends one thing at a time: locked until the view changes. */
function useLockedSend(view: PlayerView, sendInput: (input: Input) => void) {
  const [sentOn, setSentOn] = useState<PlayerView | null>(null);
  const locked = sentOn === view;
  // The ref also holds back a second tap that arrives before the next render.
  const last = useRef<{ view: PlayerView; at: number } | null>(null);

  useEffect(() => {
    if (!sentOn) return;
    const timer = setTimeout(() => setSentOn(null), RESEND_MS);
    return () => clearTimeout(timer);
  }, [sentOn]);

  const send = (input: Input) => {
    const now = performance.now();
    if (last.current?.view === view && now - last.current.at < RESEND_MS) return;
    last.current = { view, at: now };
    setSentOn(view);
    sendInput(input);
  };
  return { send, locked };
}

function Play({ view, me, players, sendInput, onRanking }: Omit<Props, "lastEvent"> & { onRanking: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [asking, setAsking] = useState<{ seq: number; action: Action; text: Confirmation } | null>(null);
  const { send, locked } = useLockedSend(view, sendInput);
  const mine = view.me;
  const options = mine?.options ?? null;
  const nameOf = (id: string) => (id === me.id ? "Você" : (players.find((p) => p.id === id)?.name ?? "Jogador"));

  const shownAt = useRef(0);
  const myTurn = options !== null;
  useEffect(() => {
    if (!myTurn) return;
    shownAt.current = performance.now();
    vibrate([150, 80, 150]);
  }, [myTurn, view.turnSeq]);

  // A question only lives as long as the turn it was asked in.
  const question = asking && options && asking.seq === view.turnSeq ? asking : null;
  const act = (action: Action) => send({ type: "act", seq: view.turnSeq, action });
  const onAct = (action: Action) => {
    if (!options || performance.now() - shownAt.current < ARM_MS) return;
    const text = confirmationFor(action, options);
    if (text) setAsking({ seq: view.turnSeq, action, text });
    else act(action);
  };

  const hasMenu = view.isLeader || (mine !== null && view.config.mode === "cash");
  const spectatorText = view.removed
    ? "O líder tirou você desta partida."
    : view.myPlace !== null
      ? `Você saiu do torneio em ${view.myPlace}º lugar. Acompanhe pela TV.`
      : "Você está assistindo. Acompanhe pela TV.";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5 [@media(max-height:640px)]:gap-1">
      <TurnStrip view={view} meId={me.id} nameOf={nameOf} onRanking={onRanking} onMenu={hasMenu ? () => setMenuOpen(true) : null} />
      <Board view={view} />
      {mine ? (
        <>
          {view.myPlace !== null && <p className="shrink-0 text-center text-xl leading-tight text-pop-yellow">Você ficou em {view.myPlace}º lugar.</p>}
          {mine.cards.length > 0 ? (
            <PeekCards cards={mine.cards} handName={mine.handName} handNo={view.handNo} />
          ) : (
            <p className="grid min-h-0 flex-1 place-items-center px-4 text-center text-xl text-white/80">Sem cartas nesta mão.</p>
          )}
          <MyChips me={mine} />
          <Actions view={view} me={mine} step={view.blinds.big} locked={locked} onAct={onAct} send={send} />
        </>
      ) : (
        <p className="m-auto max-w-xs rounded-2xl bg-ink-3 px-4 py-3 text-center text-2xl leading-tight">{spectatorText}</p>
      )}

      {question && (
        <ConfirmDialog
          text={question.text}
          onConfirm={() => {
            act(question.action);
            setAsking(null);
          }}
          onCancel={() => setAsking(null)}
        />
      )}
      {menuOpen && hasMenu && <TableMenu view={view} meId={me.id} players={players} sendInput={send} onClose={() => setMenuOpen(false)} />}
    </div>
  );
}

export default function PokerController({ view, me, players, sendInput, lastEvent }: Props) {
  const [rankingOpen, setRankingOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const openRanking = () => setRankingOpen(true);

  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejected = event?.type === "rejected" && event.playerId === me.id && lastEvent?.key !== dismissedKey ? event.message : null;
  const toastKey = lastEvent?.key ?? 0;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col text-white">
      {/* Flat backdrop over the forest photo, right above `body::before`. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-ink-2" style={{ zIndex: -1 }} />
      {view.phase === "setup" ? (
        <Setup view={view} meId={me.id} players={players} sendInput={sendInput} onRanking={openRanking} />
      ) : view.phase === "final" ? (
        <Final view={view} meId={me.id} players={players} />
      ) : (
        <Play view={view} me={me} players={players} sendInput={sendInput} onRanking={openRanking} />
      )}
      {rankingOpen && <RankingSheet onClose={() => setRankingOpen(false)} />}
      <Toast toastKey={toastKey} message={rejected} onDismiss={dismiss} />
    </div>
  );
}
