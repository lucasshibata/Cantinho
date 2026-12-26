"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon } from "@party-games/ui";
import { useEffect } from "react";
import { ART } from "./art";
import { CardGrid } from "./card-grid";
import { Parrot } from "./host-parrot";
import { cardOwnerName, checkTitle, missingText, stageLabel, WIN_MODE_LABEL } from "./texts";
import type { CheckView, ControlInput, HostView } from "./types";

type Send = (input: ControlInput) => void;

/** Colunas de confete caindo (só CSS; some com `prefers-reduced-motion`). */
const CONFETTI = [
  { left: "2%", duration: 6.5, delay: 0 },
  { left: "18%", duration: 8, delay: -3 },
  { left: "34%", duration: 7, delay: -5 },
  { left: "50%", duration: 9, delay: -1 },
  { left: "66%", duration: 7.5, delay: -4 },
  { left: "82%", duration: 8.5, delay: -2 },
];

function Confetti() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {CONFETTI.map((c) => (
        <img
          key={c.left}
          src={ART.confetti}
          alt=""
          draggable={false}
          className="bingo-confetti absolute top-0 aspect-square w-[32vh] max-w-none"
          style={{ left: c.left, animationDuration: `${c.duration}s`, animationDelay: `${c.delay}s` }}
        />
      ))}
    </div>
  );
}

/** Título "BINGO! Fulano" no miolo creme da explosão. */
function BurstTitle({ text }: { text: string }) {
  return (
    <div className="bingo-burst-in relative -mb-[5vh] flex w-[min(30rem,28vh)] items-center justify-center">
      <img src={ART.burst} alt="" draggable={false} className="aspect-[242/239] w-full select-none" />
      <div className="absolute inset-0 flex items-center justify-center px-[22%] text-center">
        <span className="text-[3.6vh] leading-[0.9] break-words text-violet-900">{text}</span>
      </div>
    </div>
  );
}

function WinCard({
  check,
  owner,
  drawn,
  prize,
  stageName,
}: {
  check: CheckView;
  owner: string;
  drawn: ReadonlySet<number>;
  prize: string;
  stageName: string;
}) {
  const winCells = new Set(check.winCells);
  return (
    <div className="flex w-[min(26rem,40vh)] flex-col items-center gap-2">
      <BurstTitle text={checkTitle(check, owner)} />
      <div className="bingo-pop flex w-full flex-col items-center gap-2 rounded-3xl bg-emerald-600 p-4">
        <div className="text-lg font-bold text-white/90">
          Cartela #{check.cardId} · {stageName}
        </div>
        <CardGrid
          cells={check.cells}
          className="w-full text-[min(2rem,3.4vh)]"
          marker="stamp"
          winAnimation
          lookOf={(n, index) => (winCells.has(index) ? "win" : n === 0 || drawn.has(n) ? "marked" : "plain")}
        />
        {prize && <div className="text-center text-2xl font-black text-amber-200">Prêmio: {prize}</div>}
      </div>
    </div>
  );
}

function SoftCard({
  check,
  owner,
  drawn,
}: {
  check: CheckView;
  owner: string;
  drawn: ReadonlySet<number>;
}) {
  return (
    <div className="bingo-pop flex w-[22rem] flex-col items-center gap-2 rounded-3xl bg-ink-2 p-4">
      <div className="text-center text-3xl font-black text-white">{checkTitle(check, owner)}</div>
      <div className="text-lg font-bold text-white/85">Cartela #{check.cardId}</div>
      <CardGrid
        cells={check.cells}
        className="w-full text-[min(1.6rem,3vh)]"
        marker="stamp"
        lookOf={(n) => (n === 0 || drawn.has(n) ? "marked" : "plain")}
      />
      {check.result === "not_yet" && (
        <div className="text-2xl font-black text-amber-300">{missingText(check.missing)}</div>
      )}
    </div>
  );
}

function ResumeButtons({ view, send }: { view: HostView; send: Send }) {
  const { stages } = view.settings;
  const next = stages[view.stage + 1];
  const current = stages[view.stage];
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {view.controls.canAdvance && next ? (
        <>
          <BigButton block={false} className="px-8 text-2xl" onClick={() => send({ type: "resume", advance: true })}>
            Próximo prêmio: {WIN_MODE_LABEL[next.mode]}
          </BigButton>
          <BigButton
            block={false}
            variant="secondary"
            className="px-8 text-2xl"
            onClick={() => send({ type: "resume" })}
          >
            Continuar valendo {current ? WIN_MODE_LABEL[current.mode] : "este prêmio"}
          </BigButton>
        </>
      ) : (
        <BigButton block={false} className="px-10 text-2xl" onClick={() => send({ type: "resume" })}>
          Continuar sorteio
        </BigButton>
      )}
      <BigButton block={false} variant="secondary" className="px-10 text-2xl" onClick={() => send({ type: "finish" })}>
        Encerrar partida
      </BigButton>
    </div>
  );
}

/**
 * Conferências na tela: festa do BINGO (espera Continuar/Encerrar) ou "Ainda não!" (some sozinho, ou no
 * "Fechar", com Esc ou clicando fora). */
export function CheckCelebration({
  view,
  players,
  send,
}: {
  view: HostView;
  players: readonly PublicPlayer[];
  send: Send;
}) {
  const canDismiss = view.checks.length > 0 && !view.controls.canResume;
  useEffect(() => {
    if (!canDismiss) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") send({ type: "dismiss_checks" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canDismiss, send]);

  if (view.checks.length === 0) return null;
  const drawn = new Set(view.drawn.map((b) => b.n));
  const anyWin = view.checks.some((c) => c.result === "win");
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 overflow-hidden bg-black/75 p-6"
      onClick={(e) => {
        if (canDismiss && e.target === e.currentTarget) send({ type: "dismiss_checks" });
      }}
    >
      {anyWin && <Confetti />}
      <div className="relative flex flex-wrap items-end justify-center gap-6">
        {anyWin && <Parrot pose="bingo" className="w-[11rem] shrink-0" />}
        {!anyWin && view.checks.some((c) => c.result === "not_yet") && (
          <Parrot pose="ainda-nao" className="w-[8rem] shrink-0" />
        )}
        {view.checks.map((check) => {
          const owner = cardOwnerName(players, check.playerId, check.cardId);
          return check.result === "win" ? (
            <WinCard
              key={check.id}
              check={check}
              owner={owner}
              drawn={drawn}
              prize={view.settings.stages[check.stage]?.prize ?? ""}
              stageName={stageLabel(check.stage)}
            />
          ) : (
            <SoftCard key={check.id} check={check} owner={owner} drawn={drawn} />
          );
        })}
      </div>
      <div className="relative">
        {canDismiss ? (
          <BigButton block={false} className="px-10 text-2xl" onClick={() => send({ type: "dismiss_checks" })}>
            <Icon name="close" /> Fechar
          </BigButton>
        ) : (
          <ResumeButtons view={view} send={send} />
        )}
      </div>
    </div>
  );
}
