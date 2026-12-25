"use client";

import { useState, type ReactNode } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { PlayerAvatar, cn } from "@party-games/ui";
import {
  ART,
  CONTROLLER_ART,
  DECK_POSE,
  mascotArt,
  phonePose,
} from "./art";
import { DECKS, DECK_IDS } from "./decks";
import type { DeckId } from "./decks";
import { Art, DECK_FRAME, Mascot, MostLikelyStyles, StageBackdrop, TimeTube, usePreloadArt } from "./look";
import type { Input, PlayerView } from "./types";

type Players = readonly PublicPlayer[];
type ViewOf<P extends PlayerView["phase"]> = Extract<PlayerView, { phase: P }>;

/** Desenho grande e um recado, no meio da tela. */
function Message({ art, title, children }: { art: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center">
      {art}
      <div className="text-balance text-3xl leading-tight text-white">{title}</div>
      {children && <div className="text-xl text-white/90">{children}</div>}
    </div>
  );
}

const MASCOT_SIZE = "size-[min(14rem,34dvh)]";

function PromptCard({ prompt }: { prompt: string }) {
  return (
    <div className="ml-card shrink-0 px-10 py-3.5 text-center text-ink [--f:1.5rem]">
      <div className="text-base text-violet-800">Quem é mais provável…</div>
      <div className={cn("text-balance leading-tight", prompt.length > 45 ? "text-xl" : "text-2xl")}>
        …de {prompt}?
      </div>
    </div>
  );
}

function Setup({ canChoose, onChoose }: { canChoose: boolean; onChoose(deck: DeckId): void }) {
  if (!canChoose) {
    return (
      <Message
        art={<Mascot pose="impaciente" className={MASCOT_SIZE} />}
        title="Aguardando a escolha da versão"
      >
        O VIP ou a TV escolhe as frases.
      </Message>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-4 overflow-y-auto p-1">
      <h2 className="mt-auto text-balance text-center text-3xl text-white">
        Qual versão vamos jogar?
      </h2>
      {DECK_IDS.map((id, i) => (
        <button
          key={id}
          type="button"
          onClick={() => onChoose(id)}
          className={cn(
            DECK_FRAME[id],
            "flex shrink-0 select-none items-center gap-3 px-6 py-5 text-left text-white transition-transform [--f:2.4rem] active:scale-95",
            "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
            i === DECK_IDS.length - 1 && "mb-auto",
          )}
        >
          <Art src={mascotArt(DECK_POSE[id])} className="size-24 shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="text-2xl">{DECKS[id].label}</span>
            <span className="text-lg leading-tight text-white/90">{DECKS[id].description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Voting({
  view,
  players,
  onVote,
}: {
  view: ViewOf<"voting">;
  players: Players;
  onVote(id: string): void;
}) {
  const [pending, setPending] = useState<{ round: number; id: string } | null>(null);
  const chosenId = view.myVote ?? (pending?.round === view.round ? pending.id : null);
  const vote = (id: string) => {
    if (chosenId) return;
    setPending({ round: view.round, id });
    onVote(id);
  };
  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2.5">
      <PromptCard prompt={view.prompt} />
      <TimeTube
        remainingMs={view.remainingMs}
        durationMs={view.durationMs}
        resetKey={view.round}
        className="shrink-0 [--h:1.75rem]"
      />
      <div aria-live="polite" className="text-center text-lg text-white">
        {chosenId ? "Voto enviado! Olhe para a TV" : `Rodada ${view.round} de ${view.totalRounds}: toque em alguém`}
      </div>
      <div
        className={cn(
          "grid min-h-0 flex-1 auto-rows-min gap-2.5 overflow-y-auto p-1.5",
          view.options.length > 6 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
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
                "relative flex min-h-24 touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-2xl border-4 p-1.5 transition-transform active:scale-95",
                "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                selected ? "border-amber-300" : "border-ink/60",
                chosenId !== null && !selected && "opacity-40",
              )}
              style={{ backgroundColor: player.color }}
            >
              <PlayerAvatar player={player} size="md" />
              <span className="max-w-full truncate text-lg text-white [text-shadow:0_2px_0_#0b0618]">
                {player.name}
              </span>
              {selected && (
                <Art src={ART.stamp} className="ml-stamp absolute -right-1.5 -top-1.5 size-11" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function revealTitle(view: ViewOf<"reveal">): string {
  if (view.nobodyVoted) return "Ninguém votou";
  if (view.iWasElected) return "A turma escolheu você!";
  if (view.votedWithMajority) return "Você votou com a maioria!";
  return view.myVote ? "Você votou diferente da maioria" : "Você não votou dessa vez";
}

function Reveal({ view, players }: { view: ViewOf<"reveal">; players: Players }) {
  const winners = view.winnerIds.map((id) => players.find((p) => p.id === id)?.name ?? "?");
  const voted = players.find((p) => p.id === view.myVote);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Message
        art={<Mascot pose={phonePose(view)} className={MASCOT_SIZE} />}
        title={revealTitle(view)}
      >
        {view.nobodyVoted ? "Ninguém pontuou." : `Mais provável: ${winners.join(" e ")}`}
      </Message>
      <div className="flex flex-col items-center gap-2 pb-4">
        <div className="rounded-2xl bg-ink-2/85 px-6 py-1 text-5xl tabular-nums text-emerald-300">
          +{view.gained}
        </div>
        {voted && !view.nobodyVoted && (
          <div className="flex items-center gap-2 text-lg text-white">
            Seu voto: <PlayerAvatar player={voted} size="sm" /> {voted.name}
          </div>
        )}
      </div>
    </div>
  );
}

function Final({ view }: { view: ViewOf<"final"> }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Message
        art={<Mascot pose={phonePose(view)} className={MASCOT_SIZE} />}
        title={view.rank ? `Você ficou em ${view.rank}º lugar` : "Fim de jogo"}
      >
        {view.points} pontos neste jogo
      </Message>
      <div className="flex flex-col items-center gap-2 pb-4">
        {view.titles.map((t) => (
          <div key={t.id} className="ml-card flex items-center gap-2 px-9 py-2.5 text-xl leading-tight text-ink [--f:1.2rem]">
            <Art src={t.id === "in-sync" ? ART.highFive : ART.medal} className="size-9" />
            {t.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function Screen({ view, players, sendInput }: ControllerViewProps<PlayerView, Input>) {
  if (!view.isParticipant) {
    return (
      <Message art={<Art src={ART.peeking} className="w-48" />} title="Você está assistindo">
        Você entra no próximo jogo.
      </Message>
    );
  }
  switch (view.phase) {
    case "setup":
      return (
        <Setup
          canChoose={view.canChoose}
          onChoose={(deck) => sendInput({ type: "start", deck })}
        />
      );
    case "voting":
      return (
        <Voting
          view={view}
          players={players}
          onVote={(targetId) => sendInput({ type: "vote", targetId })}
        />
      );
    case "reveal":
      return <Reveal view={view} players={players} />;
    case "final":
      return <Final view={view} />;
  }
}

export default function MostLikelyController(props: ControllerViewProps<PlayerView, Input>) {
  usePreloadArt(CONTROLLER_ART);
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <MostLikelyStyles />
      <StageBackdrop />
      <Screen {...props} />
    </div>
  );
}
