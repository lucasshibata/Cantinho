"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { CardGrid, type CellLook } from "./card-grid";
import { BALL_SPIN_MS, MAX_NUMBER } from "./constants";
import { ConfirmDialog } from "./dialog";
import { Ball, BingoStyles } from "./look";
import { ballLabel } from "./numbers";
import { CheckCardModal, IntervalStepper, SetupOptions } from "./panels";
import { missingText, placeLabel, sortedWinners, WIN_MODE_LABEL } from "./texts";
import type { ControlsView, Input, PlayerView } from "./types";

type Send = (input: Input) => void;

/**
 * Esconde a bolinha nova enquanto a TV gira o globo (`BALL_SPIN_MS`), para o celular não
 * entregar o número antes da hora. Devolve quantas bolinhas mostrar.
 */
function useVisibleCount(count: number): number {
  const [hidden, setHidden] = useState(0);
  const previous = useRef(count);
  useEffect(() => {
    const before = previous.current;
    previous.current = count;
    if (count <= before) {
      setHidden(0);
      return;
    }
    setHidden(count - before);
    const timer = window.setTimeout(() => setHidden(0), BALL_SPIN_MS);
    return () => window.clearTimeout(timer);
  }, [count]);
  return Math.max(0, count - hidden);
}

/** Contagem regressiva local (a espera depois do bingo falso). */
function useCountdown(ms: number): number {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms <= 0) return;
    const end = performance.now() + ms;
    const timer = window.setInterval(() => {
      const rest = Math.max(0, end - performance.now());
      setLeft(rest);
      if (rest <= 0) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [ms]);
  return left;
}

function Message({ icon, title, children }: { icon: "eye" | "hourglass" | "trophy" | "party"; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
      <div className="text-6xl text-white">
        <Icon name={icon} />
      </div>
      <div className="text-balance text-2xl font-black text-white">{title}</div>
      {children && <div className="text-lg text-white/85">{children}</div>}
    </div>
  );
}

/** Controles do globo no celular do VIP (os mesmos da TV). */
function VipControls({ controls, view, send }: { controls: ControlsView; view: PlayerView; send: Send }) {
  const [dialog, setDialog] = useState<"check" | "undo" | "reset" | "finish" | null>(null);
  const close = () => setDialog(null);
  const last = view.drawn[view.drawn.length - 1];
  const small = "min-h-0 py-3 text-base";
  return (
    <details className="rounded-2xl bg-ink-2/85 p-3 ring-1 ring-white/20" open={controls.canResume}>
      <summary className="cursor-pointer select-none text-lg font-black text-white">
        Controles do globo (VIP)
      </summary>
      <div className="mt-3 flex flex-col gap-2">
        {controls.canResume ? (
          <div className="grid grid-cols-2 gap-2">
            <BigButton className={small} onClick={() => send({ type: "resume" })}>
              Continuar sorteio
            </BigButton>
            <BigButton variant="secondary" className={small} onClick={() => send({ type: "finish" })}>
              Encerrar
            </BigButton>
          </div>
        ) : (
          <BigButton disabled={!controls.canDraw} onClick={() => send({ type: "draw" })}>
            {view.drawn.length >= MAX_NUMBER ? "Todas as bolinhas saíram" : "Sortear bolinha"}
          </BigButton>
        )}
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-ink/60 p-2">
          <BigButton
            block={false}
            variant={controls.auto ? "danger" : "secondary"}
            className="min-h-0 px-4 py-2 text-base"
            disabled={!controls.auto && !controls.canAuto}
            onClick={() => send({ type: "auto", on: !controls.auto })}
          >
            {controls.auto ? "Pausar auto" : "Automático"}
          </BigButton>
          <IntervalStepper
            seconds={view.settings.autoIntervalS}
            onChange={(autoIntervalS) => send({ type: "configure", autoIntervalS })}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <BigButton variant="secondary" className={small} disabled={!controls.canCheck} onClick={() => setDialog("check")}>
            Conferir cartela
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canUndo} onClick={() => setDialog("undo")}>
            Desfazer
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canReset} onClick={() => setDialog("reset")}>
            Nova partida
          </BigButton>
          <BigButton variant="secondary" className={small} disabled={!controls.canFinish} onClick={() => setDialog("finish")}>
            Encerrar
          </BigButton>
        </div>
      </div>
      {dialog === "check" && (
        <CheckCardModal onCheck={(cardId) => send({ type: "check_card", cardId })} onClose={close} />
      )}
      {dialog === "undo" && last !== undefined && (
        <ConfirmDialog
          title="Desfazer última bolinha?"
          message={`A bolinha ${ballLabel(last)} volta para o globo.`}
          confirmLabel="Desfazer"
          onConfirm={() => send({ type: "undo" })}
          onCancel={close}
        />
      )}
      {dialog === "reset" && (
        <ConfirmDialog
          title="Começar nova partida?"
          message="Todas as bolinhas voltam para o globo e os vencedores são apagados. As cartelas continuam as mesmas."
          confirmLabel="Nova partida"
          onConfirm={() => send({ type: "reset" })}
          onCancel={close}
        />
      )}
      {dialog === "finish" && (
        <ConfirmDialog
          title="Encerrar o bingo?"
          message="A partida acaba e vai para o placar da sala."
          confirmLabel="Encerrar"
          onConfirm={() => send({ type: "finish" })}
          onCancel={close}
        />
      )}
    </details>
  );
}

/** Resultado da última conferência desta cartela (bingo ou "ainda não"). */
function MyStatus({ view, me }: { view: PlayerView; me: string }) {
  const mine = [...view.checks].reverse().find((c) => c.playerId === me);
  const myWin = view.winners.find((w) => w.playerId === me);
  if (myWin) {
    return (
      <div className="bingo-pop rounded-2xl bg-emerald-500 p-3 text-center text-2xl font-black text-white">
        <Icon name="trophy" /> BINGO! {placeLabel(myWin.place)}
      </div>
    );
  }
  if (mine?.result === "not_yet") {
    return (
      <div className="bingo-pop rounded-2xl bg-rose-500 p-3 text-center text-xl font-black text-white">
        Ainda não! {missingText(mine.missing)}.
      </div>
    );
  }
  if (view.missing === 1) {
    return (
      <div className="rounded-2xl bg-amber-300 p-2 text-center text-xl font-black text-ink">
        Por uma!
      </div>
    );
  }
  return null;
}

function Playing({ view, me, send }: { view: PlayerView; me: string; send: Send }) {
  const card = view.card;
  const visibleCount = useVisibleCount(view.drawn.length);
  const visible = view.drawn.slice(0, visibleCount);
  const visibleSet = new Set(visible);
  const last = visible[visible.length - 1] ?? null;
  const marks = new Set(view.marks);
  const cooldown = useCountdown(view.claimCooldownMs);

  // Vibra (Android) quando sai um número da sua cartela.
  const lastSeen = useRef(last);
  useEffect(() => {
    if (last !== null && last !== lastSeen.current && card?.cells.includes(last)) {
      navigator.vibrate?.(80);
    }
    lastSeen.current = last;
  }, [last, card]);

  const lookOf = (n: number): CellLook => {
    if (n === 0 || marks.has(n)) return "marked";
    return visibleSet.has(n) ? "drawn" : "plain";
  };

  return (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-ink-2/85 p-3">
        {last !== null ? (
          <Ball key={visible.length} n={last} size="4.5rem" className="bingo-drop" />
        ) : (
          <Ball n={null} size="4.5rem" className="opacity-50" />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-3xl font-black text-white">{last !== null ? ballLabel(last) : "Aguarde…"}</span>
          <span className="text-sm font-bold text-white/80">
            {visible.length} de {MAX_NUMBER} · vale {WIN_MODE_LABEL[view.settings.winMode]}
          </span>
        </div>
        <div className="flex -space-x-2">
          {visible
            .slice(-4, -1)
            .reverse()
            .map((n, i) => (
              <Ball key={`${i}-${n}`} n={n} size="2.25rem" />
            ))}
        </div>
      </div>

      <MyStatus view={view} me={me} />

      {card && (
        <div className="flex flex-col gap-1">
          <CardGrid
            cells={card.cells}
            className="w-full text-[min(7vw,2.25rem)]"
            lookOf={lookOf}
            onCell={(n) => send({ type: "mark", n, on: !marks.has(n) })}
          />
          <div className="flex justify-between px-1 text-sm text-white/80">
            <span>Toque para marcar</span>
            <span>Cartela #{card.id}</span>
          </div>
        </div>
      )}

      <BigButton
        className={cn("min-h-20 text-4xl", view.canClaim && "bg-amber-400 text-ink shadow-[0_6px_0_0_#b45309]")}
        disabled={!view.canClaim}
        onClick={() => send({ type: "claim" })}
      >
        {view.hasWon
          ? "Você já fez bingo!"
          : cooldown > 0
            ? `Espere ${Math.ceil(cooldown / 1000)} s`
            : "BINGO!"}
      </BigButton>
    </>
  );
}

export default function BingoController({ view, me, sendInput }: ControllerViewProps<PlayerView, Input>) {
  if (!view.isParticipant) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col justify-center">
        <Message icon="eye" title="Você está assistindo">
          Você ganha uma cartela no próximo bingo. Se tiver uma de papel, jogue com ela!
        </Message>
      </div>
    );
  }

  const controls = view.controls;
  return (
    <div className="flex min-h-0 w-full flex-1 touch-manipulation flex-col gap-3 overflow-y-auto pb-2">
      <BingoStyles />

      {view.phase === "setup" && (
        <>
          {controls ? (
            <div className="flex flex-col gap-3 rounded-2xl bg-ink-2/85 p-3">
              <SetupOptions
                settings={view.settings}
                compact
                onConfigure={(patch) => sendInput({ type: "configure", ...patch })}
              />
              <BigButton disabled={!controls.canBegin} onClick={() => sendInput({ type: "begin" })}>
                Começar o sorteio
              </BigButton>
            </div>
          ) : (
            <Message icon="hourglass" title="Quase lá!">
              Vale: {WIN_MODE_LABEL[view.settings.winMode]}. Esperando o sorteio começar.
            </Message>
          )}
          {view.card && (
            <div className="flex flex-col gap-1">
              <span className="text-center text-sm font-bold text-white/80">
                Sua cartela #{view.card.id}
              </span>
              <CardGrid cells={view.card.cells} className="w-full text-[min(7vw,2.25rem)]" />
            </div>
          )}
        </>
      )}

      {view.phase === "playing" && (
        <>
          <Playing view={view} me={me.id} send={sendInput} />
          {controls && <VipControls controls={controls} view={view} send={sendInput} />}
        </>
      )}

      {view.phase === "final" && <FinalResult view={view} me={me.id} />}
    </div>
  );
}

function FinalResult({ view, me }: { view: PlayerView; me: string }) {
  const mine = view.winners.find((w) => w.playerId === me);
  const winners = sortedWinners(view.winners);
  return (
    <div className="flex flex-1 flex-col justify-center">
      <Message icon={mine ? "trophy" : "party"} title={mine ? `Você ficou em ${placeLabel(mine.place)}!` : "Fim do bingo"}>
        {winners.length === 0
          ? "Ninguém fez bingo desta vez."
          : `${winners.length} ${winners.length === 1 ? "cartela ganhou" : "cartelas ganharam"}.`}
      </Message>
    </div>
  );
}
