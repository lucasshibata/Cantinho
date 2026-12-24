"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Answer, CannotPlay } from "./controller-answer";
import { Message } from "./controller-message";
import { Result, Standing } from "./controller-result";
import type { AnswerInput, PlayerView } from "./types";

function Screen({ view, send }: { view: PlayerView; send(input: AnswerInput): void }) {
  switch (view.phase) {
    case "setup":
      return (
        <Message icon="hourglass" title="Esperando a TV">
          {view.quizTitle ?? "O quiz é carregado na tela principal."}
        </Message>
      );
    case "round_intro":
      return (
        <Message icon="flag" title={view.roundName}>
          <p>
            Rodada {view.round} de {view.totalRounds}
          </p>
          {view.me === null && <p>Você está assistindo.</p>}
        </Message>
      );
    case "reading":
      if (view.paused) return <Message icon="hourglass" title="Jogo pausado" />;
      if (!view.canPlay) return <CannotPlay spectator={view.me === null} />;
      return (
        <Message icon="eye" title="Olhe para a TV">
          Leia a pergunta. As opções aparecem já já.
        </Message>
      );
    case "answering":
      if (!view.canPlay) return <CannotPlay spectator={view.me === null} />;
      return <Answer view={view} send={send} />;
    case "reveal":
      return <Result view={view} />;
    case "leaderboard":
    case "round_ranking":
      return (
        <Message
          icon="trophy"
          title={view.phase === "leaderboard" ? "Placar na TV" : "Fim da rodada"}
        >
          {view.me ? <Standing me={view.me} /> : <p>Você está assistindo.</p>}
        </Message>
      );
    case "final":
      return (
        <Message
          icon={view.me?.rank === 1 ? "trophy" : "party"}
          iconClassName="text-amber-300"
          title={view.me ? `Você ficou em ${view.me.rank}º lugar` : "Fim de jogo"}
        >
          {view.me && (
            <>
              <Standing me={view.me} />
              <p>{view.me.correct === 1 ? "1 acerto" : `${view.me.correct} acertos`}</p>
            </>
          )}
          <p>{view.quizTitle}</p>
        </Message>
      );
  }
}

export default function TriviaController({
  view,
  sendInput,
}: ControllerViewProps<PlayerView, AnswerInput>) {
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col text-white">
      <Screen view={view} send={sendInput} />
    </div>
  );
}
