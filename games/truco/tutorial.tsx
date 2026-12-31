"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { CARDS_PER_HAND, TARGET } from "./constants";
import { HandStage, ManilhaStage, OrderStage, ScoreStage, TricksStage, TrucoStage } from "./tutorial-scenes";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

const tutorial: GameTutorial = {
  goal: `Em times, ganhe mãos de melhor de 3 e chegue primeiro a ${TARGET} tentos.`,
  scenes: [
    {
      id: "order",
      title: "Quem ganha de quem",
      caption: "Manilhas ganham de todas. No baralho vazio saem o 4, o 5, o 6 e o 7 que não são manilha.",
      beats: [0, 500, 1800, 3200, 4600],
      durationMs: 7500,
      Stage: OrderStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "card" },
        { beat: 4, sound: "match" },
      ],
    },
    {
      id: "manilhas",
      title: "Manilhas",
      caption: "No Paulista a vira escolhe a manilha. No Mineiro são sempre as mesmas quatro.",
      beats: [0, 900, 2500, 5200],
      durationMs: 9500,
      Stage: ManilhaStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 3, sound: "whoosh" },
      ],
    },
    {
      id: "tricks",
      title: "Melhor de 3 vazas",
      caption: `${CARDS_PER_HAND} cartas cada. Se a 3ª empata, leva quem ganhou a 1ª.`,
      beats: [0, 800, 2200, 3600, 5600],
      durationMs: 8500,
      Stage: TricksStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "card" },
        { beat: 3, sound: "card" },
        { beat: 4, sound: "match" },
      ],
    },
    {
      id: "hand",
      title: "Suas cartas, só no celular",
      caption: "Só você vê a sua mão. Arraste uma carta para cima para jogar.",
      beats: [0, 900, 2700, 4300],
      durationMs: 7500,
      Stage: HandStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 3, sound: "card" },
      ],
    },
    {
      id: "truco",
      title: "Truco!",
      caption: "Peça na sua vez. O adversário aceita, aumenta ou corre.",
      beats: [0, 900, 2400, 4200, 5800],
      durationMs: 8500,
      Stage: TrucoStage,
      sounds: [
        { beat: 1, sound: "strike" },
        { beat: 3, sound: "match" },
      ],
    },
    {
      id: "score",
      title: "Reta final",
      caption: "Faltando pouco para ganhar, o time olha as cartas antes de jogar. Sem truco.",
      beats: [0, 900, 2500, 4300],
      durationMs: 8000,
      Stage: ScoreStage,
      sounds: [{ beat: 3, sound: "turn" }],
    },
  ],
  controls: [
    { icon: <Icon name="eye" />, label: "Suas cartas ficam aqui", detail: "Só você vê. Não mostre para os adversários." },
    { icon: <Icon name="hand" />, label: "Arraste a carta para cima", detail: "Ou toque nela e depois em Jogar." },
    { icon: <Icon name="lock" />, label: "Ligue Encoberta", detail: "Da 2ª vaza em diante. A carta não vale nada." },
    { icon: <Icon name="zap" />, label: "Toque em Truco!", detail: "Na sua vez. Depois vêm Seis, Nove e Doze." },
    { icon: <Icon name="chat" />, label: "Provoque pelo balão", detail: "A frase aparece na TV. Sem exagero." },
  ],
};

export default tutorial;
