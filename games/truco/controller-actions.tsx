"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { frame } from "./art";
import { RAISE_LABEL, VARIANT_RULES } from "./constants";
import { actionPanel, suggestChoices } from "./controller-logic";
import type { Input, PlayerView, SuggestionChoice } from "./types";

/** Color of the texts on each painted wood. */
const TONES = {
  yellow: "text-ink",
  green: "text-white",
  red: "text-white",
  orange: "text-ink",
  dark: "text-white",
} as const;

function Button({
  tone,
  onClick,
  disabled,
  pressed,
  className,
  children,
}: {
  tone: keyof typeof TONES;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cn(
        "flex min-h-12 min-w-0 touch-manipulation select-none flex-col items-center justify-center px-2 py-1 text-2xl leading-none active:translate-y-0.5",
        disabled ? "text-white" : TONES[tone],
        className,
      )}
      style={frame(disabled ? "off" : tone)}
    >
      {children}
    </button>
  );
}

const Sub = ({ children }: { children: ReactNode }) => <span className="text-base leading-tight">{children}</span>;

const SUGGEST_LABEL: Record<SuggestionChoice, string> = { accept: "Aceita!", run: "Corre!", raise: "Aumenta!" };
const DECIDE_LABEL: Record<SuggestionChoice, string> = { accept: "Joga!", run: "Corre!", raise: "Aumenta!" };

function Suggestions({ view }: { view: PlayerView }) {
  if (view.suggestions.length === 0) return null;
  const labels = view.phase === "decision" ? DECIDE_LABEL : SUGGEST_LABEL;
  return (
    <p className="flex flex-wrap justify-center gap-1 text-lg leading-tight" aria-live="polite">
      {view.suggestions.map((s) => (
        <span key={s.playerId} className="max-w-full truncate rounded-full bg-ink-3 px-2">
          {view.seats.find((seat) => seat.playerId === s.playerId)?.name ?? "Parceiro"}: {labels[s.choice]}
        </span>
      ))}
    </p>
  );
}

/** Running is kept apart from the other buttons, so nobody gives up by accident. */
function RunButton({ view, send }: { view: PlayerView; send: (input: Input) => void }) {
  return (
    <Button tone="red" className="mx-auto mt-2 min-h-11 w-11/12 flex-row gap-2" onClick={() => send({ type: "run" })}>
      <span>
        <Icon name="run" /> Correr
      </span>
      {view.runCost !== null && <Sub>eles ganham {view.runCost}</Sub>}
    </Button>
  );
}

export function Actions({
  view,
  send,
  selected,
  faceDown,
  onFaceDown,
  onPlay,
}: {
  view: PlayerView;
  send: (input: Input) => void;
  selected: number | null;
  faceDown: boolean;
  onFaceDown: (on: boolean) => void;
  onPlay: (slot: number) => void;
}) {
  const panel = actionPanel(view);
  const rules = VARIANT_RULES[view.options.variant];

  if (panel === "decide") {
    return (
      <div className="flex shrink-0 flex-col gap-1">
        <Suggestions view={view} />
        <Button tone="green" className="min-h-14" onClick={() => send({ type: "accept" })}>
          <span>Jogar</span>
          <Sub>vale {rules.specialValue}</Sub>
        </Button>
        <RunButton view={view} send={send} />
      </div>
    );
  }

  if (panel === "answer" && view.pending) {
    return (
      <div className="flex shrink-0 flex-col gap-1">
        <Suggestions view={view} />
        <div className="flex gap-2">
          <Button tone="green" className="min-h-14 flex-1" onClick={() => send({ type: "accept" })}>
            <span>Desce!</span>
            <Sub>aceitar, vale {view.pending.value}</Sub>
          </Button>
          {view.raise && (
            <Button tone="orange" className="min-h-14 flex-1" onClick={() => send({ type: "raise" })}>
              <span>{RAISE_LABEL[view.raise.name]}</span>
              <Sub>aumentar para {view.raise.value}</Sub>
            </Button>
          )}
        </div>
        <RunButton view={view} send={send} />
      </div>
    );
  }

  if (panel === "suggest") {
    const labels = view.phase === "decision" ? DECIDE_LABEL : SUGGEST_LABEL;
    return (
      <div className="flex shrink-0 flex-col gap-1">
        <Suggestions view={view} />
        <p className="text-center text-lg leading-tight">Palpite para o parceiro:</p>
        <div className="flex gap-2">
          {suggestChoices(view).map((choice) => (
            <Button key={choice} tone="dark" className="flex-1 text-xl" onClick={() => send({ type: "suggest", choice })}>
              {labels[choice]}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  if (panel === "turn") {
    return (
      <div className="flex shrink-0 flex-col gap-2">
        {view.raise && (
          <Button tone="orange" className="min-h-14 flex-row gap-2" onClick={() => send({ type: "raise" })}>
            <span className="text-3xl">{RAISE_LABEL[view.raise.name]}</span>
            <Sub>vale {view.raise.value}</Sub>
          </Button>
        )}
        {view.canPlay && (
          <div className="flex gap-2">
            {view.canPlayFaceDown && (
              <Button tone={faceDown ? "yellow" : "dark"} pressed={faceDown} className="flex-1 text-xl" onClick={() => onFaceDown(!faceDown)}>
                <span>
                  <Icon name={faceDown ? "check" : "lock"} /> Encoberta
                </span>
              </Button>
            )}
            <Button tone="yellow" className="flex-1" disabled={selected === null} onClick={() => selected !== null && onPlay(selected)}>
              {selected === null ? <Sub>Arraste uma carta ↑</Sub> : <span>Jogar</span>}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <p className="shrink-0 px-3 py-2 text-center text-lg leading-tight" style={frame("dark")}>
      Na sua vez, arraste uma carta para cima.
    </p>
  );
}
