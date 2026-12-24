"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import type { IconName } from "@party-games/ui";
import type { ReactNode } from "react";
import {
  BEST_OF_OPTIONS,
  CHOOSE_SECONDS_OPTIONS,
  FINAL_EXTRA_ROUNDS,
  HAND_SIZE_OPTIONS,
  MIN_TOURNAMENT_PLAYERS,
  winsNeeded,
} from "./settings";
import type { Mode, Settings } from "./settings";

const FOCUS =
  "touch-manipulation focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300";

const MODES: Record<Mode, { label: string; detail: string; icon: IconName }> = {
  duel: { label: "Duelo", detail: "Só duas pessoas, frente a frente.", icon: "swords" },
  tournament: {
    label: "Torneio",
    detail: "A turma toda, com chaves sorteadas.",
    icon: "trophy",
  },
};

const SECONDS_LABEL: Record<Settings["chooseSeconds"], string> = {
  10: "Relâmpago",
  25: "Normal",
  45: "Com calma",
};

export interface SetupPanelProps {
  settings: Settings;
  participantIds: string[];
  players: readonly PublicPlayer[];
  tv?: boolean;
  onConfigure(patch: Partial<Settings>): void;
  onStart(): void;
}

function Field({ label, hint, tv, children }: { label: string; hint?: string; tv: boolean; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="rounded-2xl bg-ink-2/85 p-3">
      <div className={cn("font-black text-white", tv ? "text-2xl" : "text-lg")}>{label}</div>
      {hint && <p className={cn("text-white/85", tv ? "text-lg" : "text-sm")}>{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Choice({ on, tv, onClick, children }: { on: boolean; tv: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        FOCUS,
        "flex min-h-12 flex-1 flex-col items-center justify-center rounded-xl px-3 py-1.5 font-black leading-tight",
        on ? "bg-amber-300 text-ink" : "bg-ink-3/90 text-white ring-1 ring-white/30",
        tv ? "text-2xl" : "text-lg",
      )}
    >
      {children}
    </button>
  );
}

function Toggle({ label, hint, on, tv, onChange }: { label: string; hint: string; on: boolean; tv: boolean; onChange(next: boolean): void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(FOCUS, "flex w-full items-center gap-3 rounded-2xl bg-ink-2/85 p-3 text-left text-white")}
    >
      <span className="min-w-0 flex-1">
        <span className={cn("block font-black", tv ? "text-2xl" : "text-lg")}>{label}</span>
        <span className={cn("block text-white/85", tv ? "text-lg" : "text-sm")}>{hint}</span>
      </span>
      <span
        className={cn(
          "shrink-0 rounded-full px-3 py-1 font-black",
          on ? "bg-emerald-400 text-ink" : "bg-ink-3 text-white ring-1 ring-white/30",
          tv ? "text-xl" : "text-base",
        )}
      >
        {on ? "Sim" : "Não"}
      </span>
    </button>
  );
}

function Duelists({ settings, participantIds, players, tv, onConfigure }: Required<Omit<SetupPanelProps, "onStart">>) {
  const toggle = (id: string) => {
    const ids = settings.duelIds;
    onConfigure({
      duelIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-2),
    });
  };
  return (
    <Field label="Quem vai duelar?" hint="Se não escolher, a gente sorteia." tv={tv}>
      {participantIds.map((id) => {
        const player = players.find((p) => p.id === id);
        if (!player) return null;
        const on = settings.duelIds.includes(id);
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(id)}
            className={cn(
              FOCUS,
              "flex min-h-11 items-center gap-2 rounded-full px-3 font-bold",
              on ? "bg-amber-300 text-ink" : "bg-ink-3/90 text-white ring-1 ring-white/30",
              tv ? "text-xl" : "text-base",
            )}
          >
            <InlineAvatar player={player} /> {player.name}
          </button>
        );
      })}
    </Field>
  );
}

/** Mode and settings, before the first card. The same panel on the TV and on the VIP's phone. */
export function SetupPanel({ settings, participantIds, players, tv = false, onConfigure, onStart }: SetupPanelProps) {
  const tournament = settings.mode === "tournament";
  const missing = tournament ? MIN_TOURNAMENT_PLAYERS - participantIds.length : 0;
  return (
    <div className={cn("flex w-full flex-col", tv ? "max-w-6xl gap-5" : "gap-3")}>
      <div className={cn("grid grid-cols-2", tv ? "gap-5" : "gap-3")}>
        {(["duel", "tournament"] as const).map((mode) => {
          const on = settings.mode === mode;
          const { label, detail, icon } = MODES[mode];
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={on}
              onClick={() => onConfigure({ mode })}
              className={cn(
                FOCUS,
                "flex flex-col items-center gap-1 rounded-3xl text-center text-white",
                on ? "bg-violet-700 ring-4 ring-amber-300" : "bg-ink-2/85 ring-2 ring-white/30",
                tv ? "p-5" : "p-3",
              )}
            >
              <Icon name={icon} className={cn("text-amber-300", tv ? "text-6xl" : "text-4xl")} />
              <span className={cn("font-black", tv ? "text-4xl" : "text-2xl")}>{label}</span>
              <span className={cn("font-bold text-white/85", tv ? "text-xl" : "text-sm")}>{detail}</span>
            </button>
          );
        })}
      </div>

      {!tournament && participantIds.length > 2 && (
        <Duelists {...{ settings, participantIds, players, tv, onConfigure }} />
      )}

      <div className={cn("grid", tv ? "grid-cols-3 gap-5" : "gap-3")}>
        <Field label="Melhor de" tv={tv}>
          {BEST_OF_OPTIONS.map((n) => (
            <Choice key={n} on={settings.bestOf === n} tv={tv} onClick={() => onConfigure({ bestOf: n })}>
              {n}
              <span className="text-sm font-bold">vence com {winsNeeded(n)}</span>
            </Choice>
          ))}
        </Field>
        <Field label="Tempo por carta" tv={tv}>
          {CHOOSE_SECONDS_OPTIONS.map((n) => (
            <Choice key={n} on={settings.chooseSeconds === n} tv={tv} onClick={() => onConfigure({ chooseSeconds: n })}>
              {n}s<span className="text-sm font-bold">{SECONDS_LABEL[n]}</span>
            </Choice>
          ))}
        </Field>
        <Field label="Cartas na mão" tv={tv}>
          {HAND_SIZE_OPTIONS.map((n) => (
            <Choice key={n} on={settings.handSize === n} tv={tv} onClick={() => onConfigure({ handSize: n })}>
              {n}
              <span className="text-sm font-bold">{n === 3 ? "mais sorte" : "mais escolha"}</span>
            </Choice>
          ))}
        </Field>
      </div>

      <div className={cn("grid", tv ? "gap-5" : "gap-3", tv && tournament && "grid-cols-3")}>
        <Toggle
          label="Elementos à mostra"
          hint="Todos veem os elementos da mão do rival, sem os números."
          on={settings.openElements}
          tv={tv}
          onChange={(openElements) => onConfigure({ openElements })}
        />
        {tournament && (
          <>
            <Toggle
              label="Grande final"
              hint={`A final é melhor de ${settings.bestOf + FINAL_EXTRA_ROUNDS}.`}
              on={settings.bigFinal}
              tv={tv}
              onChange={(bigFinal) => onConfigure({ bigFinal })}
            />
            <Toggle
              label="Palpites"
              hint="Quem está fora aposta no vencedor. Os acertos desempatam a classificação."
              on={settings.guesses}
              tv={tv}
              onChange={(guesses) => onConfigure({ guesses })}
            />
          </>
        )}
      </div>

      <div className={cn("w-full", tv && "mx-auto max-w-xl")}>
        <BigButton disabled={missing > 0} onClick={onStart}>
          {tournament ? "Sortear as chaves" : "Começar o duelo"}
        </BigButton>
        {missing > 0 && (
          <p role="status" className={cn("mt-2 text-center font-bold text-amber-300", tv ? "text-xl" : "text-base")}>
            O torneio precisa de pelo menos {MIN_TOURNAMENT_PLAYERS} jogadores. Dá para completar com
            bots no lobby.
          </p>
        )}
      </div>
    </div>
  );
}
