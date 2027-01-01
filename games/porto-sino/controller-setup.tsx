"use client";

import { BigButton, Icon, cn } from "@party-games/ui";
import { REACT_CHOICES_MS, TURN_CHOICES_MS } from "./constants";
import type { Input, MatchOptions, PlayerView } from "./types";

const REACT_NAMES = ["Rápido", "Normal", "Com calma"];
const seconds = (ms: number) => `${ms / 1000} s`;

function Choices({
  title,
  values,
  current,
  name,
  onPick,
}: {
  title: string;
  values: readonly number[];
  current: number;
  name?: (index: number) => string | undefined;
  /** Only the leader taps. */
  onPick: ((ms: number) => void) | null;
}) {
  return (
    <section aria-label={title} className="shrink-0">
      <h2 className="text-center text-lg leading-tight">{title}</h2>
      <div className="flex gap-1.5">
        {values.map((ms, i) => (
          <button
            key={ms}
            type="button"
            disabled={!onPick}
            aria-pressed={current === ms}
            onClick={() => onPick?.(ms)}
            className={cn("min-h-12 flex-1 rounded-xl px-1 py-1 leading-tight", current === ms ? "bg-pop-yellow text-ink" : "bg-ink-3")}
          >
            {name && <span className="block text-lg leading-none">{name(i)}</span>}
            <span className="block text-lg leading-none">{seconds(ms)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Setup({ view, send, onHelp }: { view: PlayerView; send: (input: Input) => void; onHelp: () => void }) {
  const pick = view.isLeader ? (options: Partial<MatchOptions>) => send({ type: "set_options", options }) : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-1">
      <p className="title-pop text-center text-2xl">Porto Sino</p>
      <Choices title="Tempo por jogada" values={TURN_CHOICES_MS} current={view.options.turnMs} onPick={pick && ((turnMs) => pick({ turnMs }))} />
      <Choices
        title="Tempo para reagir"
        values={REACT_CHOICES_MS}
        current={view.options.reactMs}
        name={(i) => REACT_NAMES[i]}
        onPick={pick && ((reactMs) => pick({ reactMs }))}
      />
      {!view.isLeader && <p className="text-center text-xl leading-tight">{view.leaderName ?? "O líder"} está arrumando a mesa</p>}
      <button type="button" onClick={onHelp} className="min-h-11 shrink-0 rounded-xl bg-ink-3 text-xl">
        <Icon name="question" /> Como jogar
      </button>
      {view.isLeader && <BigButton onClick={() => send({ type: "start" })}>Começar</BigButton>}
    </div>
  );
}
