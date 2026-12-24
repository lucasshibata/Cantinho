"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { FORGOTTEN_PENALTY, ROUNDS } from "./constants";
import { DrawStage, ScoreStage, SpecialsStage } from "./tutorial-rest";
import { DoubleStage, HigherStage, PileStage } from "./tutorial-turn";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

const tutorial: GameTutorial = {
  goal: `Pegue poucas cartas da mesa. Quem somar mais pontos em ${ROUNDS} rodadas vence.`,
  scenes: [
    {
      id: "higher",
      title: "Igual ou maior",
      caption: "Na sua vez, jogue uma carta de valor igual ou maior que o valor em jogo.",
      beats: [0, 1200, 2900, 4100],
      durationMs: 7500,
      Stage: HigherStage,
      sounds: [
        { beat: 2, sound: "tap" },
        { beat: 3, sound: "card" },
      ],
    },
    {
      id: "double",
      title: "Igualou? Dobrou!",
      caption: "Jogou exatamente o valor em jogo, ele dobra. Um par vale a soma das duas cartas.",
      beats: [0, 1200, 3000, 4600],
      durationMs: 8500,
      Stage: DoubleStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "match" },
        { beat: 3, sound: "point" },
      ],
    },
    {
      id: "pile",
      title: "Sem carta? Pegue a pilha",
      caption: "As cartas vão para a sua pilha e contam contra você. Depois, abra com qualquer número.",
      beats: [0, 1300, 2800, 3900],
      durationMs: 8500,
      Stage: PileStage,
      sounds: [
        { beat: 1, sound: "wrong" },
        { beat: 2, sound: "tap" },
        { beat: 3, sound: "whoosh" },
      ],
    },
    {
      id: "draw",
      title: "Não esqueça de comprar!",
      caption: `Compre e depois finalize. Quem esquece pega o Ops! Esqueci!, que tira ${FORGOTTEN_PENALTY} ponto.`,
      beats: [0, 1000, 1700, 3000, 4800, 6200],
      durationMs: 9500,
      Stage: DrawStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 2, sound: "card" },
        { beat: 3, sound: "tap" },
        { beat: 5, sound: "wrong" },
      ],
    },
    {
      id: "specials",
      title: "Cartas especiais",
      caption: "Passa a vez e Inverte não mudam o número e, em geral, não abrem a subida.",
      beats: [0, 700, 2700, 4700],
      durationMs: 8500,
      Stage: SpecialsStage,
      sounds: [
        { beat: 1, sound: "plim" },
        { beat: 2, sound: "plim" },
        { beat: 3, sound: "plim" },
      ],
    },
    {
      id: "score",
      title: "Fim da rodada",
      caption: "Menos cartas na pilha, mais pontos. Empates dividem a posição.",
      beats: [0, 1400, 3200, 5000],
      durationMs: 8500,
      Stage: ScoreStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "win" },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="hand" />,
      label: "Toque numa carta e em Jogar",
      detail: "Para um par, toque nas duas cartas iguais antes de Jogar.",
    },
    {
      icon: <Icon name="layers" />,
      label: "Toque em Pegar pilha",
      detail: "Quando não der (ou não quiser) jogar em cima do valor.",
    },
    {
      icon: <Icon name="warning" />,
      label: "Toque em Comprar",
      detail: "Depois de jogar, no botão laranja pequeno. A mão volta ao limite.",
    },
    {
      icon: <Icon name="check" />,
      label: "Toque em Finalizar turno",
      detail: "Passa a vez. Comprou antes?",
    },
  ],
};

export default tutorial;
