"use client";

import { BigButton, cn } from "@party-games/ui";
import { ROUND_CHOICES, TURN_CHOICES } from "./constants";
import { Mascot } from "./look";
import type { BotLevel, Input, MatchOptions, PlayerView, TurnSeconds } from "./types";

type Send = (input: Input) => void;

const LEVELS: readonly { id: BotLevel; label: string }[] = [
  { id: "easy", label: "Fácil" },
  { id: "medium", label: "Médio" },
  { id: "hard", label: "Difícil" },
];

export function turnLabel(seconds: TurnSeconds): string {
  return seconds === null ? "Sem limite" : `${seconds} s`;
}

function Chip({ selected, disabled, onClick, children }: { selected: boolean; disabled: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-10 touch-manipulation rounded-xl px-3 py-1.5 text-sm font-black ring-2 disabled:cursor-default",
        selected ? "bg-amber-300 text-ink ring-amber-200" : "bg-ink-3/90 text-white ring-white/25",
      )}
    >
      {children}
    </button>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-black uppercase tracking-widest text-white/85">{title}</h3>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/** Options of the match: the VIP edits (every change sends the full set), the others read. */
export function SetupPanel({ view, send }: { view: PlayerView; send: Send }) {
  const editable = view.canConfigure;
  const options = view.options;
  const change = (patch: Partial<MatchOptions>) => send({ type: "set_options", options: { ...options, ...patch } });
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-ink-2/85 p-3" aria-label="Opções da partida">
      <h2 className="flex items-center gap-2 text-xl font-black text-amber-300">
        <Mascot pose="acena" className="-my-1.5 h-11" />
        {editable ? "Opções da partida" : "Aguardando o VIP começar"}
      </h2>
      <Row title="Tempo por vez">
        {TURN_CHOICES.map((s) => (
          <Chip key={String(s)} selected={options.turnSeconds === s} disabled={!editable} onClick={() => change({ turnSeconds: s })}>
            {turnLabel(s)}
          </Chip>
        ))}
      </Row>
      <Row title="Rodadas">
        {ROUND_CHOICES.map((r) => (
          <Chip key={r} selected={options.rounds === r} disabled={!editable} onClick={() => change({ rounds: r })}>
            {r}
          </Chip>
        ))}
      </Row>
      <Row title="Bots">
        {LEVELS.map((l) => (
          <Chip key={l.id} selected={options.botLevel === l.id} disabled={!editable} onClick={() => change({ botLevel: l.id })}>
            {l.label}
          </Chip>
        ))}
      </Row>
      {editable && <BigButton onClick={() => send({ type: "start" })}>Começar</BigButton>}
    </section>
  );
}
