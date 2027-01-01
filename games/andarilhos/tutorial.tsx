"use client";

import type { GameTutorial } from "@party-games/ui";
import { INN_NAMES, MEAL_POINTS, TRAVELERS_OFFERED } from "./config";
import { ALL_ART } from "./art";
import { CoinIcon, SpaceIcon, TravelerPortrait } from "./look";
import { PlacesStage, TurnStage } from "./tutorial-road";
import { EndStage, InnStage, MarketStage, PaintingStage } from "./tutorial-stops";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

const tutorial: GameTutorial = {
  goal: `Caminhe até o ${INN_NAMES[INN_NAMES.length - 1]} e termine a viagem com mais pontos.`,
  art: ALL_ART,
  scenes: [
    {
      id: "turn",
      title: "Quem está atrás joga",
      caption: "Vá para qualquer parada livre à frente. Quem pula longe perde o que ficou para trás.",
      beats: [0, 1800, 3600, 5800, 7800],
      durationMs: 10000,
      Stage: TurnStage,
      sounds: [
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "bounce" },
        { beat: 4, sound: "tap" },
      ],
    },
    {
      id: "places",
      title: "Parada ocupada",
      caption: "Na segunda vaga, quem chega depois joga antes.",
      beats: [0, 1800, 3600, 5600],
      durationMs: 8400,
      Stage: PlacesStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 2, sound: "bounce" },
        { beat: 3, sound: "plim" },
      ],
    },
    {
      id: "market",
      title: "Mercado: monte conjuntos",
      caption: "Lembranças de categorias diferentes formam um conjunto, e cada uma vale mais.",
      beats: [0, 1300, 2800, 4300, 6000],
      durationMs: 8800,
      Stage: MarketStage,
      sounds: [
        { beat: 1, sound: "coin" },
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "coin" },
      ],
    },
    {
      id: "paintings",
      title: "Pinte as paisagens",
      caption: "Cada parte da pintura vale mais que a anterior.",
      beats: [0, 1200, 2600, 4000, 6000],
      durationMs: 8800,
      Stage: PaintingStage,
      sounds: [
        { beat: 1, sound: "match" },
        { beat: 2, sound: "match" },
        { beat: 3, sound: "point" },
      ],
    },
    {
      id: "inn",
      title: "Hospedaria: hora de comer",
      caption: `Uma refeição vale ${MEAL_POINTS} pontos, e ninguém repete um prato na viagem.`,
      beats: [0, 1400, 3200, 5000, 6800],
      durationMs: 9400,
      Stage: InnStage,
      sounds: [
        { beat: 1, sound: "match" },
        { beat: 2, sound: "match" },
        { beat: 3, sound: "match" },
        { beat: 4, sound: "bounce" },
      ],
    },
    {
      id: "end",
      title: "Fim da viagem",
      caption: "Quando todo mundo chega, saem os prêmios. Mais pontos vence.",
      beats: [0, 1400, 3000, 4600, 6800],
      durationMs: 9600,
      Stage: EndStage,
      sounds: [
        { beat: 1, sound: "point" },
        { beat: 2, sound: "point" },
        { beat: 3, sound: "point" },
        { beat: 4, sound: "win" },
      ],
    },
  ],
  controls: [
    {
      icon: <TravelerPortrait travelerId="merchant" className="size-[1.6em]" />,
      label: "Escolha seu viajante",
      detail: `Toque em um dos ${TRAVELERS_OFFERED}. Cada um tem uma habilidade.`,
    },
    {
      icon: <SpaceIcon kind="village" className="text-[1.6em]" />,
      label: "Toque na parada e confirme",
      detail: "Na sua vez, escolha até onde andar e toque no botão embaixo.",
    },
    {
      icon: <CoinIcon className="text-[1.4em]" />,
      label: "Compre, ofereça ou coma",
      detail: "No mercado, no santuário e na hospedaria a escolha é sua.",
    },
    {
      icon: <SpaceIcon kind="encounter" className="text-[1.6em]" />,
      label: "Toque no seu retrato",
      detail: "No alto da tela: abre as suas lembranças, pinturas e pratos.",
    },
  ],
};

export default tutorial;
