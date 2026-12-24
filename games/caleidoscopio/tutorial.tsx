"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { EndStage, FloorStage, LineStage, WallStage } from "./tutorial-board";
import { MarkerStage, TakeStage } from "./tutorial-pick";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

const tutorial: GameTutorial = {
  goal: "Monte o vitral que vale mais pontos. O jogo acaba quando alguém completa uma linha.",
  scenes: [
    {
      id: "take",
      title: "Pegue uma cor",
      caption: "Escolha um forno e leve TODOS os vidros de uma cor. Os outros vão para o meio.",
      beats: [0, 900, 2200, 3500],
      durationMs: 7500,
      Stage: TakeStage,
      sounds: [
        { beat: 2, sound: "tap" },
        { beat: 3, sound: "whoosh" },
      ],
    },
    {
      id: "marker",
      title: "Também vale pegar do meio",
      caption: "O primeiro a pegar do meio leva o marcador: vai para os cacos, mas começa a próxima.",
      beats: [0, 1200, 2400, 4200],
      durationMs: 8000,
      Stage: MarkerStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 2, sound: "whoosh" },
        { beat: 3, sound: "plim" },
      ],
    },
    {
      id: "line",
      title: "Encha uma fileira",
      caption: "Cada fileira aceita uma cor só. E não vale cor que o vitral daquela linha já tem.",
      beats: [0, 1100, 2100, 3900, 5700],
      durationMs: 9500,
      Stage: LineStage,
      sounds: [
        { beat: 2, sound: "card" },
        { beat: 3, sound: "wrong" },
        { beat: 4, sound: "wrong" },
      ],
    },
    {
      id: "floor",
      title: "Sobrou? Vira caco",
      caption: "O que não cabe na fileira cai nos cacos e tira pontos no fim da rodada.",
      beats: [0, 1200, 2600, 4200],
      durationMs: 8000,
      Stage: FloorStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "hit" },
        { beat: 3, sound: "wrong" },
      ],
    },
    {
      id: "wall",
      title: "Fileira cheia vira vitral",
      caption: "No fim da rodada, um vidro vai para o vitral e pontua com os vizinhos grudados.",
      beats: [0, 1200, 2700, 4200, 5700],
      durationMs: 9000,
      Stage: WallStage,
      sounds: [
        { beat: 1, sound: "whoosh" },
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "coin" },
        { beat: 4, sound: "point" },
      ],
    },
    {
      id: "end",
      title: "Linha completa: fim!",
      caption: "Linha completa no vitral encerra o jogo. Aí entram os bônus. Mais pontos vence!",
      beats: [0, 1200, 3000, 4500, 6000],
      durationMs: 9000,
      Stage: EndStage,
      sounds: [
        { beat: 1, sound: "match" },
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "coin" },
        { beat: 4, sound: "win" },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="hand" />,
      label: "Toque num vidro",
      detail: "Escolhe aquela cor, no forno ou no meio.",
    },
    {
      icon: <Icon name="layers" />,
      label: "Toque numa fileira",
      detail: "Ou nos cacos. O celular mostra o que vai acontecer.",
    },
    {
      icon: <Icon name="check" />,
      label: "Toque em Confirmar",
      detail: "Envia a jogada. Cancelar desfaz a escolha.",
    },
    {
      icon: <Icon name="hourglass" />,
      label: "Planeje fora da vez",
      detail: "Monte a jogada e toque em Planejar: ela espera a sua vez.",
    },
  ],
};

export default tutorial;
