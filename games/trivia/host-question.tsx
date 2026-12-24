"use client";

import { Icon, cn, playCue } from "@party-games/ui";
import { useEffect } from "react";
import { URGENT_SECONDS, tickSecond } from "./host-logic";
import { Avatar, type Players } from "./host-player";
import { OPTION_INDEXES, OPTION_LOOK, OptionShape, SURFACE } from "./look";
import {
  answeringQuestionSize,
  readingQuestionSize,
  revealOptionSize,
  revealQuestionSize,
  tvOptionSize,
} from "./text-size";
import type { HostView, PauseReason } from "./types";
import { useCountdown } from "./use-countdown";

type ViewOf<P extends HostView["phase"]> = Extract<HostView, { phase: P }>;

const WRAP = "min-w-0 break-words [overflow-wrap:anywhere]";

function Heading({ view }: { view: ViewOf<"reading" | "answering" | "reveal"> }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-[1rem] text-[1.6rem] font-bold">
      <span className={cn("truncate rounded-full bg-ink-2/85 px-[1.2rem] py-[0.3rem]", WRAP)}>
        {view.roundName}
      </span>
      <span className="shrink-0 rounded-full bg-ink-2/85 px-[1.2rem] py-[0.3rem]">
        Pergunta {view.questionInRound} de {view.questionsInRound} · {view.points} pontos
      </span>
    </div>
  );
}

function Question({ text, size }: { text: string; size: string }) {
  return (
    <h1 className={cn("w-full shrink-0 text-balance text-center font-black leading-[1.2]", size, WRAP)}>
      <span className="box-decoration-clone rounded-2xl bg-ink-2/85 px-[1rem]">{text}</span>
    </h1>
  );
}

function PauseOverlay({ reason }: { reason: PauseReason }) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[1.5rem] rounded-3xl bg-ink-2/95 p-[2rem] text-center ring-4 ring-amber-300"
    >
      <Icon name="hourglass" className="text-[6rem] text-amber-300" />
      <p className="text-[5rem] font-black">Jogo pausado</p>
      <p className="max-w-[60rem] text-balance text-[2.2rem] font-bold text-white/85">
        {reason === "host_away"
          ? "A TV caiu no meio da pergunta. Está tudo salvo: é só continuar."
          : "Aperte Continuar ou a tecla Espaço para voltar."}
      </p>
    </div>
  );
}

export function Reading({ view }: { view: ViewOf<"reading"> }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-[1rem]">
      <Heading view={view} />
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <Question text={view.text} size={readingQuestionSize(view.text)} />
      </div>
      {view.paused && <PauseOverlay reason={view.paused} />}
    </div>
  );
}

export function Answering({ view, players }: { view: ViewOf<"answering">; players: Players }) {
  const left = useCountdown({
    step: view.step,
    remainingMs: view.remainingMs,
    paused: view.paused !== null,
  });
  const seconds = Math.ceil(left / 1000);
  const urgent = seconds <= URGENT_SECONDS;
  const tick = tickSecond(view, left);
  useEffect(() => {
    if (tick !== null) playCue("bounce");
  }, [tick]);
  const pct = view.durationMs > 0 ? Math.min(100, (left / view.durationMs) * 100) : 0;
  const optionSize = tvOptionSize(view.options);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-[1rem]">
      <Heading view={view} />
      <Question text={view.text} size={answeringQuestionSize(view.text)} />
      <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-[1rem]">
        {OPTION_INDEXES.map((i) => (
          <li
            key={i}
            className="flex min-h-0 animate-pop-in items-center gap-[1.2rem] overflow-hidden rounded-3xl px-[1.4rem] py-[0.6rem]"
            style={{ background: OPTION_LOOK[i].fill, color: OPTION_LOOK[i].text }}
          >
            <OptionShape option={i} className="size-[5rem]" />
            <span className={cn("font-extrabold leading-[1.15]", optionSize, WRAP)}>
              {view.options[i]}
            </span>
          </li>
        ))}
      </ul>
      <div
        className={cn(SURFACE, "flex shrink-0 items-center gap-[1.2rem] px-[1.4rem] py-[0.5rem]")}
      >
        <span
          role="timer"
          className={cn(
            "w-[5rem] text-center text-[3.2rem] font-black leading-none tabular-nums",
            urgent && "text-rose-400",
          )}
        >
          {seconds}
        </span>
        <div className="h-[1.4rem] min-w-0 flex-1 overflow-hidden rounded-full bg-ink">
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-100 ease-linear",
              urgent ? "bg-rose-400" : "bg-violet-400",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="shrink-0 text-[1.5rem] font-bold">
          {view.answeredIds.length} de {view.expected} responderam
        </span>
        <div className="flex min-h-[2.5rem] max-w-[35%] flex-wrap gap-[0.3rem]">
          {view.answeredIds.map((id) => (
            <span key={id} className="animate-pop-in">
              <Avatar players={players} id={id} />
            </span>
          ))}
        </div>
      </div>
      {view.paused && <PauseOverlay reason={view.paused} />}
    </div>
  );
}

export function Reveal({ view }: { view: ViewOf<"reveal"> }) {
  const max = Math.max(1, ...view.counts);
  const optionSize = revealOptionSize(view.options);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[0.8rem]">
      <Heading view={view} />
      <Question text={view.text} size={revealQuestionSize(view.text)} />
      <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-[1rem]">
        {OPTION_INDEXES.map((i) => {
          const right = i === view.correct;
          return (
            <li
              key={i}
              className={cn(
                "flex min-h-0 flex-col justify-center gap-[0.5rem] overflow-hidden rounded-3xl px-[1.4rem] py-[0.5rem]",
                right ? "ring-[0.5rem] ring-inset ring-white" : "opacity-40",
              )}
              style={{ background: OPTION_LOOK[i].fill, color: OPTION_LOOK[i].text }}
            >
              <div className="flex items-center gap-[1rem]">
                <OptionShape option={i} className="size-[3.8rem]" />
                <span className={cn("flex-1 font-extrabold leading-[1.15]", optionSize, WRAP)}>
                  {view.options[i]}
                </span>
                {right && (
                  <span className="flex shrink-0 items-center gap-[0.4rem] rounded-full bg-ink px-[0.9rem] py-[0.3rem] text-[1.5rem] font-black text-white">
                    <Icon name="checkCircle" /> Certa
                  </span>
                )}
              </div>
              <div className="flex items-center gap-[1rem]">
                <div className="h-[1rem] flex-1 overflow-hidden rounded-full bg-ink/30">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(view.counts[i] / max) * 100}%`,
                      background: OPTION_LOOK[i].text,
                    }}
                  />
                </div>
                <span className="text-[1.6rem] font-black tabular-nums">
                  {view.counts[i]} {view.counts[i] === 1 ? "voto" : "votos"}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {view.noAnswer > 0 && (
        <p className="shrink-0 text-center text-[1.4rem] font-bold">
          <span className="rounded-full bg-ink-2/85 px-[1rem]">
            {view.noAnswer === 1 ? "1 não respondeu" : `${view.noAnswer} não responderam`}
          </span>
        </p>
      )}
      {view.explanation && (
        <div className={cn(SURFACE, "shrink-0 px-[1.4rem] py-[0.6rem]")}>
          <p className={cn("line-clamp-3 text-center text-[1.6rem] font-bold leading-[1.3]", WRAP)}>
            {view.explanation}
          </p>
        </div>
      )}
    </div>
  );
}
