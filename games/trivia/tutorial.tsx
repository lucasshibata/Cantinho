"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { DEFAULT_POINTS, OPTION_LETTERS, READING_MS } from "./constants";
import { SOUNDS } from "./sounds";
import { AnswerStage, LoadStage, PodiumStage, ReadStage, SpeedStage } from "./tutorial-scenes";

/*
 * Tutorial antes da partida (veja packages/ui/src/tutorial). As regras ensinadas vêm de
 * server.ts, rules.ts e constants.ts.
 */
const tutorial: GameTutorial = {
  goal: "Acerte as perguntas o mais rápido que puder e termine com mais pontos.",
  scenes: [
    {
      id: "load",
      title: "Escolham o quiz",
      caption: "Antes de começar, alguém envia pela TV o arquivo .txt com as perguntas.",
      beats: [0, 1200, 2600, 3700],
      durationMs: 7500,
      Stage: LoadStage,
      sounds: [{ beat: 2, sound: SOUNDS.quizLoaded }],
    },
    {
      id: "read",
      title: "Leia a pergunta na TV",
      caption: `Primeiro vem só a pergunta. As opções aparecem ${READING_MS / 1000} segundos depois.`,
      beats: [0, 700, 1700, 2700, 3700, 5200],
      durationMs: 8000,
      Stage: ReadStage,
      sounds: [
        { beat: 1, sound: SOUNDS.question },
        { beat: 4, sound: SOUNDS.options },
      ],
    },
    {
      id: "answer",
      title: "Responda no celular",
      caption: "Toque na opção certa. Não dá para trocar depois.",
      beats: [0, 900, 2000, 2700, 4000],
      durationMs: 7500,
      Stage: AnswerStage,
      sounds: [{ beat: 3, sound: SOUNDS.answer }],
    },
    {
      id: "speed",
      title: "Mais rápido, mais pontos",
      caption: `Acertar na hora vale até ${DEFAULT_POINTS} pontos. No fim do tempo, vale a metade.`,
      beats: [0, 1000, 2800, 4600, 6400],
      durationMs: 9500,
      Stage: SpeedStage,
      sounds: [
        { beat: 1, sound: SOUNDS.answer },
        { beat: 2, sound: SOUNDS.answer },
        { beat: 3, sound: SOUNDS.right },
      ],
    },
    {
      id: "podium",
      title: "Do placar ao pódio",
      caption: "O placar muda a cada pergunta. No fim, quem tem mais pontos vence!",
      beats: [0, 1000, 2200, 5000, 6000],
      durationMs: 9500,
      Stage: PodiumStage,
      sounds: [
        { beat: 1, sound: SOUNDS.ranking },
        { beat: 3, sound: SOUNDS.win },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="eye" />,
      label: "Leia a pergunta na TV",
      detail: "No celular aparecem só as opções.",
    },
    {
      icon: <Icon name="hand" />,
      label: "Toque numa opção",
      detail: `${OPTION_LETTERS.slice(0, -1).join(", ")} ou ${OPTION_LETTERS.at(-1)}. O primeiro toque já vale, sem trocar depois.`,
    },
    {
      icon: <Icon name="zap" />,
      label: "Responda rápido",
      detail: "Quanto antes acertar, mais pontos. Errar não tira pontos.",
    },
  ],
};

export default tutorial;
