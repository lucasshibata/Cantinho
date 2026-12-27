"use client";

import { cn, playClip, useLoopClip } from "@party-games/ui";
import { useEffect } from "react";
import { ART, answeringPose, revealPose } from "./art";
import { URGENT_SECONDS, tickSecond } from "./host-logic";
import { Avatar, type Players } from "./host-player";
import { Art, Mascot, OPTION_INDEXES, OPTION_LOOK, OptionShape, SURFACE, TimeTube } from "./look";
import { SOUNDS, THINKING, isThinking } from "./sounds";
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
    <h1
      className={cn(
        "nt-board w-full shrink-0 text-balance px-[3rem] py-[1.5rem] text-center font-black leading-[1.15]",
        size,
        WRAP,
      )}
    >
      {text}
    </h1>
  );
}

function PauseOverlay({ reason }: { reason: PauseReason }) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-[1rem] nt-board p-[3rem] text-center"
    >
      <Mascot pose="dorme" className="size-[16rem]" />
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
      <div className="flex min-h-0 flex-1 items-center justify-center gap-[1.5rem] overflow-hidden">
        <Mascot pose="le" className="size-[17rem]" />
        <div className="min-w-0 flex-1 [--f:3.2rem]">
          <Question text={view.text} size={readingQuestionSize(view.text)} />
        </div>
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
    if (tick !== null) playClip(SOUNDS.tick);
  }, [tick]);
  useLoopClip(THINKING, isThinking(view, left));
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
            className={cn(
              "flex min-h-0 animate-pop-in items-center gap-[1.2rem] overflow-hidden px-[1.8rem] py-[0.8rem]",
              OPTION_LOOK[i].frame,
            )}
            style={{ color: OPTION_LOOK[i].text }}
          >
            <OptionShape option={i} className="size-[6rem]" />
            <span className={cn("font-extrabold leading-[1.15]", optionSize, WRAP)}>
              {view.options[i]}
            </span>
          </li>
        ))}
      </ul>
      <div
        className={cn(SURFACE, "flex shrink-0 items-center gap-[1.2rem] px-[1.4rem] py-[0.6rem]")}
      >
        <Mascot pose={answeringPose(urgent)} className="size-[5.5rem]" />
        <span
          role="timer"
          className={cn(
            "relative flex size-[5.5rem] shrink-0 items-center justify-center text-[2.6rem] font-black leading-none tabular-nums",
            urgent && "text-rose-400",
          )}
        >
          <Art src={ART.clock} className="absolute inset-0 size-full" />
          <span className="relative">{seconds}</span>
        </span>
        <TimeTube pct={pct} urgent={urgent} className="flex-1 [--h:2.8rem]" />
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
      <div className="flex shrink-0 items-center gap-[1rem]">
        <Mascot pose={revealPose(view)} className="size-[8rem]" />
        <div className="min-w-0 flex-1">
          <Question text={view.text} size={revealQuestionSize(view.text)} />
        </div>
      </div>
      <ul className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-[1rem]">
        {OPTION_INDEXES.map((i) => {
          const right = i === view.correct;
          return (
            <li
              key={i}
              className={cn(
                "flex min-h-0 flex-col justify-center gap-[0.5rem] px-[1.8rem] py-[0.6rem]",
                OPTION_LOOK[i].frame,
                right ? "outline-[0.4rem] outline-white" : "brightness-[0.6] saturate-[0.75]",
              )}
              style={{ color: OPTION_LOOK[i].text }}
            >
              <div className="flex items-center gap-[1rem]">
                <OptionShape option={i} className="size-[3.8rem]" />
                <span className={cn("flex-1 font-extrabold leading-[1.15]", optionSize, WRAP)}>
                  {view.options[i]}
                </span>
                {right && (
                  <span className="flex shrink-0 items-center gap-[0.4rem] rounded-full bg-ink px-[0.9rem] py-[0.3rem] text-[1.5rem] font-black text-white">
                    <Art src={ART.right} className="nt-pop size-[2.4rem]" /> Certa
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
