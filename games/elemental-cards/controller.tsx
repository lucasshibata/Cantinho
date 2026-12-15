"use client";

import { useEffect, useRef } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { CardView, ELEMENT_LOOK } from "./card-view";
import { useCountdown } from "./use-countdown";
import type { Input, Outcome, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

const OUTCOME_LOOK: Record<Outcome, { text: string; className: string }> = {
  win: { text: "Você venceu a rodada!", className: "text-emerald-300" },
  lose: { text: "Você perdeu a rodada", className: "text-rose-300" },
  draw: { text: "Empate!", className: "text-amber-300" },
};

const FINAL_TEXT: Record<Outcome, string> = {
  win: "Você venceu o duelo!",
  lose: "Você perdeu o duelo",
  draw: "Duelo empatado",
};

const DOT: Record<Outcome, string> = {
  win: "bg-emerald-400",
  lose: "bg-rose-500",
  draw: "bg-amber-300",
};

function Progress({ view }: { view: PlayerView }) {
  return (
    <div className="flex items-center gap-1.5" aria-label="Resultado das rodadas">
      {Array.from({ length: view.totalRounds }, (_, i) => {
        const outcome = view.outcomes[i];
        return (
          <span
            key={i}
            className={cn("h-3 w-3 rounded-full", outcome ? DOT[outcome] : "bg-white/20")}
          />
        );
      })}
    </div>
  );
}

function Middle({ view }: { view: PlayerView }) {
  const left = useCountdown(view.remainingMs, view.round);

  if (view.status === "spectator") {
    return <p className="text-center text-2xl font-black text-white/80">Assistindo ao duelo</p>;
  }
  if (view.status === "final" && view.finalOutcome) {
    return (
      <p className="text-center text-3xl font-black text-amber-300">
        {FINAL_TEXT[view.finalOutcome]}
      </p>
    );
  }
  if (view.status === "reveal" && view.reveal) {
    const look = OUTCOME_LOOK[view.reveal.outcome];
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-4">
          <CardView card={view.reveal.myCard} size="md" />
          <span className="text-2xl font-black text-white/80">×</span>
          <CardView card={view.reveal.opponentCard} size="md" />
        </div>
        <p className={cn("text-center text-2xl font-black", look.className)}>{look.text}</p>
      </div>
    );
  }
  if (view.status === "waiting") {
    return (
      <p className="text-center text-2xl font-black text-white/80">
        Carta jogada! Esperando o adversário…
      </p>
    );
  }
  return (
    <p className="text-center text-2xl font-black text-white">
      Escolha uma carta
      {left !== null && (
        <span className="ml-2 text-lg tabular-nums text-white/80"><Icon name="timer" /> {Math.ceil(left / 1000)}s</span>
      )}
      {view.opponentHasChosen && (
        <span className="block text-base font-bold text-amber-300">O adversário já escolheu!</span>
      )}
    </p>
  );
}

export default function ElementalCardsController({
  view,
  me,
  players,
  sendInput,
}: ControllerViewProps<PlayerView, Input>) {
  const sentRound = useRef<number | null>(null);
  const opponent = players.find((p) => p.id === view.opponentId);
  const canPlay = view.status === "choosing";

  useEffect(() => {
    if (view.status === "reveal" && view.reveal?.outcome === "win") vibrate([60, 40, 60]);
  }, [view.status, view.round, view.reveal?.outcome]);

  function handlePlay(cardId: string): void {
    if (!canPlay || sentRound.current === view.round) return;
    sentRound.current = view.round;
    vibrate(30);
    sendInput({ type: "play", cardId });
  }

  return (
    <div
      className="flex min-h-0 w-full flex-1 select-none flex-col gap-3"
      style={{ touchAction: "none" }}
    >
      <div className="flex items-center justify-between text-sm font-bold text-white/85">
        <span>
          {view.round > 0 ? `Rodada ${view.round} de ${view.totalRounds}` : "Prepare-se…"}
        </span>
        <Progress view={view} />
      </div>
      <div className="flex items-center justify-between text-base font-black">
        <span className="flex items-center gap-1.5" style={{ color: me.color }}>
          <InlineAvatar player={me} /> {view.wins}
        </span>
        <span className="flex items-center gap-1.5 text-white/80">
          {view.opponentWins} {opponent && <InlineAvatar player={opponent} />}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Middle view={view} />
      </div>
      <ul className="grid grid-cols-5 gap-1.5 pb-2">
        {view.hand.map((card) => {
          const picked = view.chosenCardId === card.id;
          return (
            // Keyed by card id: a refilled card mounts in the slot and drops in.
            <li key={card.id} className="animate-card-drop">
              <button
                type="button"
                aria-label={`Jogar ${ELEMENT_LOOK[card.element].label} ${card.value}`}
                disabled={!canPlay}
                onPointerDown={() => handlePlay(card.id)}
                className={cn(
                  "block w-full rounded-[0.9rem] transition-transform active:scale-95 disabled:opacity-50",
                  picked &&
                    "-translate-y-2 opacity-100 ring-4 ring-pop-yellow disabled:opacity-100",
                )}
                style={{ touchAction: "none", WebkitUserSelect: "none" }}
              >
                <CardView card={card} size="fill" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
