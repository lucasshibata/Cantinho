"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { OPTION_LETTERS } from "./constants";
import { Message, vibrate } from "./controller-message";
import { OPTION_INDEXES, OPTION_LOOK, OptionShape, SURFACE } from "./look";
import { phoneOptionSize } from "./text-size";
import type { AnswerInput, OptionIndex, PlayerView } from "./types";
import { useCountdown } from "./use-countdown";

/** Sem confirmação do servidor nesse tempo, os botões voltam a valer. */
const CONFIRM_TIMEOUT_MS = 2_000;

type View = Extract<PlayerView, { phase: "answering" }>;

function TimeBar({ view }: { view: View }) {
  const left = useCountdown({
    step: view.step,
    remainingMs: view.remainingMs,
    paused: view.paused !== null,
  });
  const pct = view.durationMs > 0 ? Math.min(100, (left / view.durationMs) * 100) : 0;
  const seconds = Math.ceil(left / 1000);
  return (
    <div className="flex shrink-0 items-center gap-3">
      <div
        className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-2/85"
        aria-hidden="true"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-100 ease-linear",
            seconds <= 5 ? "bg-rose-400" : "bg-violet-400",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span role="timer" className="min-w-8 text-right text-2xl font-black tabular-nums">
        {seconds}
      </span>
    </div>
  );
}

export function Answer({ view, send }: { view: View; send(input: AnswerInput): void }) {
  const [pending, setPending] = useState<{ step: number; option: OptionIndex } | null>(null);
  // Bloqueia o segundo toque antes mesmo de a tela redesenhar.
  const sentStep = useRef<number | null>(null);
  const waiting = pending?.step === view.step ? pending.option : null;
  const chosen = view.myAnswer ?? waiting;

  useEffect(() => {
    if (view.myAnswer !== null || waiting === null) return;
    const id = window.setTimeout(() => {
      sentStep.current = null;
      setPending(null);
    }, CONFIRM_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [view.myAnswer, waiting]);

  const answer = (option: OptionIndex) => {
    if (sentStep.current === view.step || view.paused || view.myAnswer !== null) return;
    sentStep.current = view.step;
    setPending({ step: view.step, option });
    vibrate(30);
    send({ type: "answer", step: view.step, option });
  };

  if (chosen !== null) {
    const look = OPTION_LOOK[chosen];
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <TimeBar view={view} />
        <div
          role="status"
          className="flex min-h-0 flex-1 animate-pop-in flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl p-4 text-center"
          style={{ background: look.fill, color: look.text }}
        >
          <OptionShape option={chosen} className="size-24" />
          <p className="max-w-full break-words text-xl font-extrabold [overflow-wrap:anywhere]">
            {view.options[chosen]}
          </p>
          <p className="flex items-center gap-2 text-2xl font-black">
            {view.myAnswer === null ? (
              "Enviando…"
            ) : (
              <>
                <Icon name="checkCircle" /> Resposta registrada
              </>
            )}
          </p>
        </div>
        <p className={cn(SURFACE, "shrink-0 p-2 text-center font-bold")}>
          {view.paused ? "Jogo pausado" : "Olhe para a TV"}
        </p>
      </div>
    );
  }

  const size = phoneOptionSize(view.options);
  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2">
      <TimeBar view={view} />
      {view.paused && (
        <p role="status" className={cn(SURFACE, "shrink-0 p-2 text-center font-black")}>
          Jogo pausado. Aguarde a TV.
        </p>
      )}
      <div className="grid min-h-0 flex-1 auto-rows-fr gap-2">
        {OPTION_INDEXES.map((i) => (
          <button
            key={i}
            type="button"
            disabled={view.paused !== null}
            onClick={() => answer(i)}
            aria-label={`${OPTION_LETTERS[i]}: ${view.options[i]}`}
            className="flex min-h-0 touch-manipulation select-none items-center gap-3 overflow-hidden rounded-2xl px-3 py-1 text-left transition-transform focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300 active:scale-95 disabled:opacity-40"
            style={{ background: OPTION_LOOK[i].fill, color: OPTION_LOOK[i].text }}
          >
            <OptionShape option={i} className="size-11" />
            <span
              className={cn(
                "min-w-0 break-words font-extrabold leading-tight [overflow-wrap:anywhere]",
                size,
              )}
            >
              {view.options[i]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function CannotPlay({ spectator }: { spectator: boolean }) {
  return spectator ? (
    <Message icon="eye" title="Você está assistindo">
      Acompanhe pela TV.
    </Message>
  ) : (
    <Message icon="hourglass" title="Você entra na próxima pergunta">
      Acompanhe esta pela TV.
    </Message>
  );
}
