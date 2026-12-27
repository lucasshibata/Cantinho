"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { CONTROLLER_ART } from "./art";
import { Answer, CannotPlay } from "./controller-answer";
import { Message } from "./controller-message";
import { Result, Standing } from "./controller-result";
import { LibraryBackdrop, TriviaStyles, usePreloadArt } from "./look";
import type { AnswerInput, PlayerView } from "./types";

function Screen({ view, send }: { view: PlayerView; send(input: AnswerInput): void }) {
  switch (view.phase) {
    case "setup":
      return (
        <Message pose="le" title="Esperando a TV">
          {view.quizTitle ?? "O quiz é carregado na tela principal."}
        </Message>
      );
    case "round_intro":
      return (
        <Message pose="apresenta" title={view.roundName}>
          <p>
            Rodada {view.round} de {view.totalRounds}
          </p>
          {view.me === null && <p>Você está assistindo.</p>}
        </Message>
      );
    case "reading":
      if (view.paused) return <Message pose="dorme" title="Jogo pausado" />;
      if (!view.canPlay) return <CannotPlay spectator={view.me === null} />;
      return (
        <Message pose="apresenta" title="Olhe para a TV">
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
          pose="aplaude"
          title={view.phase === "leaderboard" ? "Placar na TV" : "Fim da rodada"}
        >
          {view.me ? <Standing me={view.me} /> : <p>Você está assistindo.</p>}
        </Message>
      );
    case "final":
      return (
        <Message
          pose={view.me?.rank === 1 ? "campeao" : "acena"}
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
  usePreloadArt(CONTROLLER_ART);
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col text-white">
      <TriviaStyles />
      <LibraryBackdrop />
      <Screen view={view} send={sendInput} />
    </div>
  );
}
