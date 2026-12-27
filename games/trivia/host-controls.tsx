"use client";

import { BigButton, Icon, cn, type BigButtonProps } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import { mainAction } from "./host-logic";
import type { HostInput, HostView } from "./types";
import { useCountdown } from "./use-countdown";

type LiveView = Exclude<HostView, { phase: "setup" }>;

function ControlButton({ className, variant = "ghost", ...props }: BigButtonProps) {
  return (
    <BigButton
      block={false}
      variant={variant}
      className={cn("min-h-0! px-[1.4rem]! py-[0.6rem]! text-[1.3rem]!", className)}
      {...props}
    />
  );
}

const isTextField = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * Espaço = ação principal. O padrão do navegador é sempre cancelado (no keydown e no keyup), senão
 * um botão que ficou com foco seria acionado junto; botões continuam respondendo ao Enter.
 */
function useSpaceKey(action: () => void): void {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.code !== "Space" || isTextField(event.target)) return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (event.type === "keydown" && !event.repeat) latest.current();
    };
    window.addEventListener("keydown", handle);
    window.addEventListener("keyup", handle);
    return () => {
      window.removeEventListener("keydown", handle);
      window.removeEventListener("keyup", handle);
    };
  }, []);
}

function SpaceHint() {
  return (
    <kbd className="rounded-md border-2 border-white/50 px-[0.5rem] font-sans text-[0.9rem] font-bold">
      Espaço
    </kbd>
  );
}

/** Liga e desliga o avanço automático (partida e prévia do quiz). */
export function AutoToggle({
  auto,
  sendInput,
  className,
}: {
  auto: boolean;
  sendInput(input: HostInput): void;
  className?: string;
}) {
  return (
    <ControlButton
      role="switch"
      aria-checked={auto}
      className={className}
      onClick={() => sendInput({ type: "auto", on: !auto })}
    >
      <Icon name="timer" /> Automático:{" "}
      <span className={auto ? "text-emerald-300" : "text-white/70"}>
        {auto ? "ligado" : "desligado"}
      </span>
    </ControlButton>
  );
}

/** Segundos até a tela avançar sozinha. */
function AutoSeconds({ step, autoInMs }: { step: number; autoInMs: number }) {
  const left = useCountdown({ step, remainingMs: autoInMs, paused: false });
  return <span className="tabular-nums">em {Math.ceil(left / 1000)}</span>;
}

/** Barra da TV: só os botões que valem na tela atual. */
export function HostControls({
  view,
  sendInput,
}: {
  view: LiveView;
  sendInput(input: HostInput): void;
}) {
  const [confirming, setConfirming] = useState(false);
  const main = mainAction(view);
  useSpaceKey(() => {
    if (main && !confirming) sendInput(main);
  });

  const bar = "flex min-h-[3.6rem] shrink-0 flex-wrap items-center justify-center gap-[1rem]";

  if (view.phase === "final") {
    return (
      <div className={bar}>
        <ControlButton key="replay" variant="primary" onClick={() => sendInput({ type: "replay" })}>
          <Icon name="reroll" /> Jogar de novo
        </ControlButton>
        <ControlButton key="new_quiz" onClick={() => sendInput({ type: "new_quiz" })}>
          <Icon name="scroll" /> Carregar outro quiz
        </ControlButton>
        <ControlButton key="close" onClick={() => sendInput({ type: "close" })}>
          <Icon name="trophy" /> Placar da sala
        </ControlButton>
      </div>
    );
  }

  if (confirming) {
    return (
      <div className={bar} role="alertdialog" aria-label="Encerrar partida">
        <span className="rounded-2xl bg-ink-2/85 px-[1.2rem] py-[0.5rem] text-[1.3rem] font-bold">
          Encerrar a partida agora?
        </span>
        <ControlButton
          key="confirm"
          variant="danger"
          onClick={() => {
            setConfirming(false);
            sendInput({ type: "finish" });
          }}
        >
          Sim, encerrar
        </ControlButton>
        <ControlButton key="cancel" onClick={() => setConfirming(false)}>
          Voltar
        </ControlButton>
      </div>
    );
  }

  const asking = view.phase === "reading" || view.phase === "answering";
  return (
    <div className={bar}>
      {view.phase !== "reading" && view.phase !== "answering" && (
        <ControlButton
          key="advance"
          variant="primary"
          onClick={() => sendInput({ type: "advance", step: view.step })}
        >
          Continuar{" "}
          {view.autoInMs !== null && <AutoSeconds step={view.step} autoInMs={view.autoInMs} />}{" "}
          <SpaceHint />
        </ControlButton>
      )}
      {asking && view.paused && (
        <ControlButton key="resume" variant="primary" onClick={() => sendInput({ type: "resume" })}>
          Continuar <SpaceHint />
        </ControlButton>
      )}
      {asking && !view.paused && (
        <ControlButton key="pause" onClick={() => sendInput({ type: "pause" })}>
          Pausar
        </ControlButton>
      )}
      {asking && (
        <ControlButton key="skip" onClick={() => sendInput({ type: "skip", step: view.step })}>
          Pular pergunta
        </ControlButton>
      )}
      <AutoToggle key="auto" auto={view.auto} sendInput={sendInput} />
      <ControlButton key="finish" onClick={() => setConfirming(true)}>
        <Icon name="flag" /> Encerrar partida
      </ControlButton>
    </div>
  );
}
