"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { FALSE_CLAIM_COOLDOWN_MS, MAX_CARDS_PER_PLAYER } from "./constants";
import { SOUNDS } from "./sounds";
import { CardsStage, PrizesStage } from "./tutorial-extras";
import { ClaimStage, FalseStage, GlobeStage, MarkStage } from "./tutorial-scenes";

/*
 * Tutorial antes da partida (veja packages/ui/src/tutorial). As regras ensinadas vêm de
 * rules.ts, cards.ts, numbers.ts e constants.ts.
 */
const tutorial: GameTutorial = {
  goal: "Complete o desenho do prêmio na sua cartela e grite BINGO!",
  scenes: [
    {
      id: "globe",
      title: "A TV é o globo",
      caption: "Ela sorteia as bolinhas e anuncia cada número.",
      beats: [0, 500, 800, 1100, 1400, 1700, 2900],
      durationMs: 6500,
      Stage: GlobeStage,
      sounds: [
        { beat: 1, sound: SOUNDS.globe },
        { beat: 5, sound: SOUNDS.ball },
      ],
    },
    {
      id: "mark",
      title: "Marque na cartela",
      caption: "O número saiu? Toque nele no seu celular.",
      beats: [0, 900, 2200, 3200],
      durationMs: 6500,
      Stage: MarkStage,
      sounds: [{ beat: 2, sound: SOUNDS.stamp }],
    },
    {
      id: "prizes",
      title: "Um prêmio de cada vez",
      caption: "A TV mostra qual desenho está valendo. As bolinhas continuam no próximo.",
      beats: [0, 900, 3000, 4200],
      durationMs: 8000,
      Stage: PrizesStage,
      sounds: [
        { beat: 1, sound: SOUNDS.win },
        { beat: 2, sound: SOUNDS.prize },
      ],
    },
    {
      id: "claim",
      title: "Completou? BINGO!",
      caption: "Fechou o desenho do prêmio? Aperte o botão BINGO!",
      beats: [0, 800, 1600, 2500, 3200, 3900],
      durationMs: 8000,
      Stage: ClaimStage,
      sounds: [
        { beat: 2, sound: SOUNDS.stamp },
        { beat: 5, sound: SOUNDS.win },
      ],
    },
    {
      id: "false",
      title: "Cuidado com o alarme falso",
      caption: `Gritou sem completar? Espere ${FALSE_CLAIM_COOLDOWN_MS / 1000} segundos para tentar de novo.`,
      beats: [0, 800, 1700, 2900, 4100],
      durationMs: 7000,
      Stage: FalseStage,
      sounds: [{ beat: 2, sound: SOUNDS.notYet }],
    },
    {
      id: "cards",
      title: "Mais cartelas",
      caption: `Jogue com até ${MAX_CARDS_PER_PLAYER} cartelas no celular, ou numa de papel.`,
      beats: [0, 800, 2400, 3800],
      durationMs: 7500,
      Stage: CardsStage,
      sounds: [
        { beat: 1, sound: SOUNDS.stamp },
        { beat: 2, sound: SOUNDS.stamp },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="hand" />,
      label: "Toque num número",
      detail: "Marca na cartela. Em Ajustes dá para marcar sozinho.",
    },
    {
      icon: <Icon name="bell" />,
      label: "Toque em BINGO!",
      detail: "Confere todas as suas cartelas no prêmio que está valendo.",
    },
    {
      icon: <Icon name="cards" />,
      label: "Escolha as cartelas",
      detail: `De 1 a ${MAX_CARDS_PER_PLAYER}, antes do sorteio começar.`,
    },
  ],
};

export default tutorial;
