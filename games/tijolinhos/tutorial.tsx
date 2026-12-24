"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { OPENING_MELD_SIZE, PENALTY_TILES } from "./constants";
import { SOUNDS } from "./sounds";
import { DrawStage, OpenStage } from "./tutorial-phone";
import { JokerStage, MeldsStage, RearrangeStage, WinStage } from "./tutorial-table";

/*
 * Tutorial antes da partida (veja packages/ui/src/tutorial). As regras ensinadas vêm de
 * rules.ts, turn.ts e melds.ts.
 */
const tutorial: GameTutorial = {
  goal: "Fique sem peças: quem esvazia o suporte primeiro vence a rodada.",
  scenes: [
    {
      id: "melds",
      title: "Forme conjuntos",
      caption: "Na mesa só valem grupos e sequências.",
      beats: [0, 700, 2400, 4600],
      durationMs: 7500,
      Stage: MeldsStage,
      sounds: [
        { beat: 1, sound: SOUNDS.played },
        { beat: 2, sound: SOUNDS.played },
      ],
    },
    {
      id: "open",
      title: "Para começar, abra",
      caption: `Baixe um conjunto de ${OPENING_MELD_SIZE} ou mais peças usando só o seu suporte.`,
      beats: [0, 700, 1400, 2100, 3200, 4200, 5400, 6300],
      durationMs: 9000,
      Stage: OpenStage,
      sounds: [
        { beat: 5, sound: SOUNDS.moved },
        { beat: 7, sound: SOUNDS.opened },
      ],
    },
    {
      id: "rearrange",
      title: "Mexa na mesa",
      caption: "Depois de abrir, complete, separe e junte os conjuntos que já estão lá.",
      beats: [0, 1200, 2800, 5000],
      durationMs: 8500,
      Stage: RearrangeStage,
      sounds: [{ beat: 2, sound: SOUNDS.moved }],
    },
    {
      id: "joker",
      title: "O curinga",
      caption: "A estrela vale qualquer peça. Da mesa, só pega quem já abriu antes.",
      beats: [0, 900, 1900, 3600],
      durationMs: 7000,
      Stage: JokerStage,
      sounds: [{ beat: 1, sound: SOUNDS.moved }],
    },
    {
      id: "draw",
      title: "Compre e olhe o tempo",
      caption: `Se o tempo acabar com a mesa errada, ela volta e você compra ${PENALTY_TILES}.`,
      beats: [0, 800, 1700, 3600, 5200],
      durationMs: 8000,
      Stage: DrawStage,
      sounds: [
        { beat: 2, sound: SOUNDS.drew },
        { beat: 4, sound: SOUNDS.penalty },
      ],
    },
    {
      id: "win",
      title: "Esvazie o suporte",
      caption: "Quem zera ganha a soma das peças que sobraram com os outros.",
      beats: [0, 1000, 2300, 3900],
      durationMs: 8000,
      Stage: WinStage,
      sounds: [
        { beat: 1, sound: SOUNDS.played },
        { beat: 2, sound: SOUNDS.gameOver },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="hand" />,
      label: "Toque nas peças",
      detail: "Do suporte e de um conjunto da mesa. Não precisa arrastar.",
    },
    {
      icon: <Icon name="target" />,
      label: "Toque no lugar",
      detail: "Num conjunto ou em Novo conjunto.",
    },
    {
      icon: <Icon name="check" />,
      label: "Confirmar",
      detail: "Encerra a sua vez. Desfazer volta tudo ao começo.",
    },
    {
      icon: <Icon name="layers" />,
      label: "Comprar",
      detail: "Sem jogada? Pegue 1 peça do monte e passe a vez.",
    },
  ],
};

export default tutorial;
