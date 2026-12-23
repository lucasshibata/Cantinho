"use client";

import { useState } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { Icon, PlayerAvatar, cn, type IconName } from "@party-games/ui";
import { DECKS, DECK_IDS } from "./decks";
import type { DeckId } from "./decks";
import type { Input, PlayerView } from "./types";
import { useCountdown } from "./use-countdown";

function TimeBar({
  remainingMs,
  durationMs,
  resetKey,
}: {
  remainingMs: number;
  durationMs: number;
  resetKey: unknown;
}) {
  const left = useCountdown(remainingMs, resetKey);
  const pct = durationMs > 0 ? Math.min(100, (left / durationMs) * 100) : 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-ink-2/85" aria-hidden="true">
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-100 ease-linear",
          pct > 25 ? "bg-violet-400" : "bg-rose-400",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Message({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <div className="text-7xl"><Icon name={icon} /></div>
      <div className="text-balance text-3xl font-black text-white">{title}</div>
      {children && <div className="text-xl text-white/85">{children}</div>}
    </div>
  );
}

function PromptCard({ prompt }: { prompt: string }) {
  return (
    <div className="rounded-2xl bg-ink-2/85 p-4 text-center">
      <div className="text-sm font-bold uppercase tracking-wide text-white/80">
        Quem é mais provável…
      </div>
      <div className="text-balance text-2xl font-black leading-snug text-white">…de {prompt}?</div>
    </div>
  );
}

function Setup({ canChoose, onChoose }: { canChoose: boolean; onChoose(deck: DeckId): void }) {
  if (!canChoose) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <Message icon="hourglass" title="Aguardando a escolha da versão">
          O VIP ou a TV escolhe as frases.
        </Message>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 w-full flex-1 touch-manipulation flex-col justify-center gap-4">
      <h2 className="text-balance text-center text-3xl font-black text-white">
        Qual versão vamos jogar?
      </h2>
      {DECK_IDS.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onChoose(id)}
          className={cn(
            "flex min-h-24 select-none items-center gap-4 rounded-2xl bg-ink-2/85 p-4 text-left text-white ring-2 transition-transform active:scale-95",
            "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
            id === "adult" ? "ring-rose-400" : "ring-violet-400",
          )}
        >
          <span className={cn("text-5xl", id === "adult" ? "text-rose-400" : "text-violet-300")}>
            <Icon name={id === "adult" ? "fire" : "smile"} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-2xl font-black">{DECKS[id].label}</span>
            <span className="text-base font-bold text-white/85">{DECKS[id].description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

export default function MostLikelyController({
  view,
  players,
  sendInput,
}: ControllerViewProps<PlayerView, Input>) {
  const [pending, setPending] = useState<{ round: number; id: string } | null>(null);
  const nameOf = (id: string | null) => players.find((p) => p.id === id)?.name ?? "?";

  if (!view.isParticipant) {
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col">
        <Message icon="eye" title="Você está assistindo">
          Você entra no próximo jogo.
        </Message>
      </div>
    );
  }

  if (view.phase === "setup") {
    return (
      <Setup
        canChoose={view.canChoose}
        onChoose={(deck) => sendInput({ type: "start", deck })}
      />
    );
  }

  if (view.phase === "voting") {
    const chosenId = view.myVote ?? (pending?.round === view.round ? pending.id : null);
    const vote = (id: string) => {
      if (chosenId) return;
      setPending({ round: view.round, id });
      sendInput({ type: "vote", targetId: id });
    };
    return (
      <div
        className="flex min-h-0 w-full flex-1 flex-col gap-4"
        style={{ touchAction: "manipulation" }}
      >
        <div className="text-center text-sm font-bold text-white/80">
          Rodada {view.round} de {view.totalRounds}
        </div>
        <PromptCard prompt={view.prompt} />
        <TimeBar
          remainingMs={view.remainingMs}
          durationMs={view.durationMs}
          resetKey={view.round}
        />
        {chosenId && (
          <div className="rounded-2xl bg-emerald-500/20 p-3 text-center text-2xl font-black text-emerald-300">
            Voto enviado! <Icon name="check" />
          </div>
        )}
        <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto">
          {view.options.map((id) => {
            const player = players.find((p) => p.id === id);
            if (!player) return null;
            const selected = chosenId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={chosenId !== null}
                aria-pressed={selected}
                onClick={() => vote(id)}
                className={cn(
                  "flex min-h-24 select-none flex-col items-center justify-center gap-1 rounded-2xl border-4 p-3 transition-transform active:scale-95",
                  "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                  selected ? "scale-105 border-white" : "border-transparent",
                  chosenId !== null && !selected && "opacity-40",
                )}
                style={{ backgroundColor: player.color, touchAction: "manipulation" }}
              >
                <PlayerAvatar player={player} size="md" />
                <span className="max-w-full truncate text-lg font-extrabold text-white drop-shadow">
                  {player.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (view.phase === "reveal") {
    const winners = view.winnerIds.map(nameOf).join(" e ");
    let icon: IconName = "question";
    let title = "Você não votou dessa vez";
    if (view.nobodyVoted) {
      icon = "meh";
      title = "Ninguém votou";
    } else if (view.votedWithMajority) {
      icon = "party";
      title = "Você votou com a maioria!";
    } else if (view.myVote) {
      icon = "eyeOff";
      title = "Você votou diferente da maioria";
    }
    return (
      <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
        <Message icon={icon} title={title}>
          {view.nobodyVoted ? "Ninguém pontuou." : `Mais provável: ${winners}`}
        </Message>
        <div className="flex flex-col items-center gap-2 pb-4">
          {view.iWasElected && (
            <div className="text-2xl font-bold text-amber-300">Você foi eleito(a)! <Icon name="trophy" /></div>
          )}
          <div className="text-5xl font-black text-emerald-300">
            {view.gained > 0 ? `+${view.gained}` : "+0"}
          </div>
          {view.myVote && !view.nobodyVoted && (
            <div className="flex items-center gap-2 text-white/85">
              Seu voto:
              {(() => {
                const p = players.find((x) => x.id === view.myVote);
                return p ? <PlayerAvatar player={p} size="sm" /> : null;
              })()}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <Message
        icon={view.rank === 1 ? "trophy" : "party"}
        title={view.rank ? `Você ficou em ${view.rank}º lugar` : "Fim de jogo"}
      >
        {view.points} pontos neste jogo
      </Message>
      <div className="flex flex-col items-center gap-2 pb-4">
        {view.titles.map((t) => (
          <div
            key={t.id}
            className="rounded-full bg-amber-400/20 px-5 py-2 text-xl font-bold text-amber-300"
          >
            {t.label}
          </div>
        ))}
      </div>
    </div>
  );
}
