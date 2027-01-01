"use client";

import { BigButton, Icon, cn } from "@party-games/ui";
import { useState, type ReactNode } from "react";
import { frame, teamFrame } from "./art";
import { DECK_LABEL, TURN_CHOICES_MS, VARIANT_RULES } from "./constants";
import { teamLabel } from "./controller-logic";
import { useSendOnce } from "./controller-hooks";
import { deckText } from "./text";
import { DECKS, VARIANTS, type Input, type MatchOptions, type PlayerView, type Team, type Variant } from "./types";

const SUMMARY: Record<Variant, string> = {
  paulista: `Manilha pela vira. Mão vale ${VARIANT_RULES.paulista.base}.`,
  mineiro: `Manilhas fixas. Mão vale ${VARIANT_RULES.mineiro.base}.`,
};

const turnLabel = (ms: number | null) => (ms === null ? "Sem limite" : `${ms / 1000}s`);

function Choice({ on, onClick, className, children }: { on: boolean; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-11 flex-1 touch-manipulation px-2 py-1 text-xl leading-tight",
        on ? "text-ink" : "text-white",
        className,
      )}
      style={frame(on ? "yellow" : "dark", "12px")}
    >
      {children}
    </button>
  );
}

function Teams({
  view,
  picked,
  onPick,
}: {
  view: PlayerView;
  picked: string | null;
  /** Only the leader taps. */
  onPick?: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {([0, 1] as Team[]).map((team) => (
        <ul key={team} className="flex min-w-0 flex-col gap-1 p-2" style={teamFrame(team, "12px")}>
          <li className="text-center text-lg leading-none">
            {teamLabel(team, null)}
            {view.myTeam === team && " (o seu)"}
          </li>
          {view.seats
            .filter((s) => s.team === team)
            .map((seat) => (
              <li key={seat.playerId}>
                <button
                  type="button"
                  disabled={!onPick}
                  aria-pressed={picked === seat.playerId}
                  onClick={() => onPick?.(seat.playerId)}
                  className={cn(
                    "flex min-h-10 w-full touch-manipulation items-center justify-center gap-1 rounded-xl px-2 text-xl leading-none",
                    picked === seat.playerId ? "bg-pop-yellow text-ink" : "bg-ink",
                  )}
                >
                  {seat.auto && <Icon name="bot" label="Bot" />}
                  <span className="truncate">{seat.name}</span>
                </button>
              </li>
            ))}
        </ul>
      ))}
    </div>
  );
}

export function Setup({ view, sendInput, onHelp }: { view: PlayerView; sendInput: (input: Input) => void; onHelp: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const { options } = view;
  const send = useSendOnce(sendInput, `${view.phase}-${view.matches}`);
  const set = (change: Partial<MatchOptions>) => sendInput({ type: "set_options", options: change });
  const help = (
    <button
      type="button"
      onClick={onHelp}
      className="min-h-9 shrink-0 touch-manipulation px-3 text-lg"
      style={frame("dark", "12px")}
    >
      <Icon name="question" /> Como jogar
    </button>
  );

  if (!view.canConfigure) {
    return (
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-1 text-center">
        <p className="title-pop text-2xl">Truco</p>
        <p className="text-3xl leading-tight text-pop-yellow">{VARIANT_RULES[options.variant].label}</p>
        <p className="text-lg leading-tight">
          {SUMMARY[options.variant]} {DECK_LABEL[options.deck]}: {deckText(options)}. Tempo por jogada: {turnLabel(options.turnMs).toLowerCase()}.
        </p>
        <Teams view={view} picked={null} />
        <p className="text-xl leading-tight">{view.leaderName ?? "O líder"} está arrumando a mesa…</p>
        {help}
      </div>
    );
  }

  const pick = (id: string) => {
    if (!picked || picked === id) return setPicked(picked ? null : id);
    sendInput({ type: "swap_seats", aId: picked, bId: id });
    setPicked(null);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
      <div className="flex shrink-0 gap-2" role="group" aria-label="Variante">
        {VARIANTS.map((v) => (
          <Choice key={v} on={options.variant === v} onClick={() => set({ variant: v })} className="py-2">
            <span className="block text-2xl leading-none">{VARIANT_RULES[v].label.replace("Truco ", "")}</span>
            <span className="block text-base leading-tight">{SUMMARY[v]}</span>
          </Choice>
        ))}
      </div>
      <div className="flex shrink-0 gap-2" role="group" aria-label="Baralho">
        {DECKS.map((deck) => (
          <Choice key={deck} on={options.deck === deck} onClick={() => set({ deck })}>
            <span className="block leading-none">{DECK_LABEL[deck]}</span>
            <span className="block text-base leading-tight">{deckText({ variant: options.variant, deck })}</span>
          </Choice>
        ))}
      </div>
      <p className="-mb-1 text-center text-lg leading-none">Tempo por jogada</p>
      <div className="flex shrink-0 gap-1" role="group" aria-label="Tempo por jogada">
        {TURN_CHOICES_MS.map((ms) => (
          <Choice key={String(ms)} on={options.turnMs === ms} onClick={() => set({ turnMs: ms })} className="px-1">
            {turnLabel(ms)}
          </Choice>
        ))}
      </div>
      <p className="-mb-1 text-center text-lg leading-none">Toque em dois para trocar de lugar</p>
      <div className="shrink-0">
        <Teams view={view} picked={picked} onPick={pick} />
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => sendInput({ type: "shuffle_teams" })}
          className="min-h-11 flex-1 touch-manipulation px-2 text-xl"
          style={frame("dark", "12px")}
        >
          <Icon name="reroll" /> Sortear times
        </button>
        {help}
      </div>
      <div className="mt-auto shrink-0 pb-2">
        <BigButton className="min-h-0! h-12 py-0! shadow-none!" style={frame("green")} onClick={() => send({ type: "start" })}>
          Começar
        </BigButton>
      </div>
    </div>
  );
}
