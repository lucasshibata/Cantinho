"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { ART, buttonFrame, mascotArt, poseFor, usePreloadArt } from "./art";
import { Board } from "./board-view";
import { Setup } from "./controller-setup";
import { useDie } from "./dice";
import { Ranking, winnerTitle } from "./ranking";
import { ShipArt } from "./ship";
import { Space } from "./space";
import { REMOVED_TEXT, describeMove, describeOutcome } from "./text";
import { THEME } from "./theme";
import { TurnClock } from "./turn-clock";
import { isRejected, type Input, type PlayerView } from "./types";
import { useFlight } from "./use-flight";

type Props = ControllerViewProps<PlayerView, Input>;

function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

function Playing({ view, me, players, sendInput }: Omit<Props, "lastEvent">) {
  const flight = useFlight(view);
  const { tray } = useDie(view);
  const nameOf = (id: string) => (id === me.id ? "Você" : (players.find((p) => p.id === id)?.name ?? "Jogador"));
  const turn = view.seats.find((s) => s.playerId === view.turnId);
  const mine = view.seats.find((s) => s.playerId === me.id);
  const myTurn = !view.spectator && view.turnId === me.id;
  const { outcome } = view;
  const notice = view.phase === "show" && flight.landed && outcome ? describeOutcome(outcome, nameOf) : null;
  const pick = (ship: number) => sendInput({ type: "move", ship });
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto">
      <div className={cn("flex w-full shrink-0 items-center gap-3 rounded-2xl px-2 py-1.5", myTurn ? "bg-pop-yellow text-ink" : "bg-ink-3")}>
        {tray("text-[2.75rem]")}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl leading-tight" role="status">
            {myTurn ? "Sua vez!" : `Vez de ${nameOf(view.turnId ?? "")}`}
          </p>
          <TurnClock remainingMs={view.remainingMs} stepSeq={view.stepSeq} dark={myTurn} className="text-lg" />
        </div>
        {turn && <ShipArt position={turn.position} className="size-10 shrink-0" />}
      </div>
      {/* As wide as the screen, unless the phone is too short for the buttons below. */}
      <div className="shrink-0" style={{ width: "min(100%, 100dvh - 18.5rem)" }}>
        <Board
          seats={flight.seats}
          moving={flight.moving}
          burst={flight.burst}
          moves={view.moves}
          movesOf={turn?.position}
          field={view.options.field}
          onPick={view.canMove ? pick : undefined}
        />
      </div>
      <div className="flex min-h-[8.25rem] w-full shrink-0 flex-col justify-center gap-2 pb-2">
        {view.canRoll ? (
          <button
            type="button"
            className="flex h-24 w-full touch-manipulation items-center justify-center gap-2 text-3xl transition-transform active:translate-y-1 active:brightness-110"
            style={buttonFrame("1rem")}
            onClick={() => sendInput({ type: "roll" })}
          >
            <Icon name="dice" /> Lançar o dado
          </button>
        ) : view.canMove && mine ? (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Escolha a nave">
            {view.moves.map((move, i) => (
              <button
                key={move.ship}
                type="button"
                onClick={() => pick(move.ship)}
                className={cn(
                  "flex min-h-14 touch-manipulation items-center gap-2 rounded-2xl px-2 py-1 text-left text-lg leading-tight text-white ring-2 ring-inset ring-white/50 active:brightness-125",
                  move.captured.length > 0 ? "bg-rose-700" : "bg-ink-3",
                )}
              >
                <span className="grid size-9 shrink-0 place-items-center bg-contain bg-center bg-no-repeat text-xl text-ink" style={{ backgroundImage: `url(${ART.badge})` }}>{i + 1}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]">{describeMove(move, mine.position, nameOf)}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 px-1 text-center" aria-live="polite">
            {notice && <img src={mascotArt(poseFor(view, flight.landed, false))} alt="" className="h-24 shrink-0" />}
            {notice ? (
              <div className="min-w-0">
                <p className="text-2xl leading-tight text-pop-yellow">{notice.title}</p>
                <p className="text-lg leading-tight">{notice.detail}</p>
                {outcome?.extra && <p className="text-lg leading-tight">Lança de novo!</p>}
              </div>
            ) : mine && !view.spectator ? (
              <p className="flex items-center justify-center gap-2 text-lg">
                <ShipArt position={mine.position} className="size-9" />
                <span style={{ color: THEME[mine.position].light }}>
                  {mine.place === null ? `Suas naves: ${THEME[mine.position].ship}` : `Você terminou em ${mine.place}º!`}
                </span>
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

export default function RotaEstelarController({ view, me, players, sendInput, lastEvent }: Props) {
  usePreloadArt();
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const acting = view.canRoll || view.canMove;
  const was = useRef(acting);
  useEffect(() => {
    if (acting && !was.current) vibrate([120, 60, 120]);
    was.current = acting;
  }, [acting]);

  const event = lastEvent && isRejected(lastEvent.event) ? lastEvent.event : null;
  const toastKey = lastEvent?.key ?? 0;
  const message = event?.playerId === me.id && toastKey !== dismissedKey ? event.message : null;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 text-white">
      <Space />
      {view.removed && view.phase !== "final" && <p className="shrink-0 rounded-2xl bg-rose-700 px-3 py-1 text-center text-base leading-tight">{REMOVED_TEXT}</p>}
      {view.phase === "setup" ? (
        <Setup view={view} me={me} sendInput={sendInput} />
      ) : view.phase === "final" ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto text-lg">
          <img
            src={view.seats.some((s) => s.playerId === me.id && s.place === 1) ? mascotArt("campea") : ART.trophy}
            alt=""
            className="h-32 shrink-0 self-center"
          />
          <h2 className="text-center text-4xl text-pop-yellow">{winnerTitle(view, players, me.id)}</h2>
          <Ranking view={view} players={players} meId={me.id} />
        </div>
      ) : (
        <Playing view={view} me={me} players={players} sendInput={sendInput} />
      )}
      <Toast toastKey={toastKey} message={message} onDismiss={dismiss} />
    </div>
  );
}
