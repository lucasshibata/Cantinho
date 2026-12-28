"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { BASE_DICE, BASE_ROLLS, WIN_FAME } from "./constants";
import { SOUNDS } from "./sounds";
import { MarketStage, WinStage } from "./tutorial-cards";
import { FacesStage, RollStage } from "./tutorial-dice";
import { OlimpoStage, YieldStage } from "./tutorial-olimpo";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

const tutorial: GameTutorial = {
  goal: `Chegue a ${WIN_FAME} de Fama ou seja a última lenda de pé.`,
  scenes: [
    {
      id: "roll",
      title: "Role os dados",
      caption: `São ${BASE_DICE} dados e até ${BASE_ROLLS} rolagens. Toque nos que quer TROCAR: os outros ficam.`,
      beats: [0, 900, 2500, 3200, 3900, 4800, 5400, 6900],
      durationMs: 9500,
      Stage: RollStage,
      sounds: [
        { beat: 1, sound: SOUNDS.dice },
        { beat: 5, sound: "tap" },
        { beat: 6, sound: SOUNDS.dice },
      ],
    },
    {
      id: "faces",
      title: "O que cada dado faz",
      caption: "Trinca de números dá Fama, pancada bate, coração cura e raio dá Energia.",
      beats: [0, 500, 2200, 3700, 5200],
      durationMs: 8500,
      Stage: FacesStage,
      sounds: [
        { beat: 1, sound: SOUNDS.fame },
        { beat: 2, sound: SOUNDS.hit },
        { beat: 3, sound: SOUNDS.heal },
        { beat: 4, sound: SOUNDS.energy },
      ],
    },
    {
      id: "olimpo",
      title: "Brigue pelo Olimpo",
      caption: "Dentro você bate em todos e apanha de todos. Fora, só bate em quem está dentro.",
      beats: [0, 900, 2400, 3900, 5600, 7400],
      durationMs: 10000,
      Stage: OlimpoStage,
      sounds: [
        { beat: 1, sound: SOUNDS.enter },
        { beat: 2, sound: SOUNDS.fame },
        { beat: 3, sound: SOUNDS.hit },
        { beat: 4, sound: SOUNDS.hit },
      ],
    },
    {
      id: "yield",
      title: "Apanhou? Fuja ou fique",
      caption: "Quem apanha lá dentro escolhe em segredo e sem pressa: não há limite de tempo.",
      beats: [0, 800, 2600, 3600, 5600],
      durationMs: 8500,
      Stage: YieldStage,
      sounds: [
        { beat: 1, sound: SOUNDS.hit },
        { beat: 2, sound: "tap" },
        { beat: 3, sound: SOUNDS.fled },
      ],
    },
    {
      id: "market",
      title: "Compre cartas",
      caption: "Depois dos dados, gaste Energia na vitrine.",
      beats: [0, 800, 2200, 3200, 4700, 6200],
      durationMs: 8500,
      Stage: MarketStage,
      sounds: [
        { beat: 2, sound: "tap" },
        { beat: 3, sound: SOUNDS.buy },
      ],
    },
    {
      id: "win",
      title: "Como vencer",
      caption: `As colunas da TV mostram quem está perto dos ${WIN_FAME} de Fama. Vida zerada elimina você.`,
      beats: [0, 800, 1800, 3100, 4300],
      durationMs: 7000,
      Stage: WinStage,
      sounds: [
        { beat: 2, sound: SOUNDS.win },
        { beat: 4, sound: SOUNDS.knockOut },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="dice" />, label: "Arraste o copo para cima", detail: "Rola os dados. O botão Rolar faz o mesmo." },
    { icon: <Icon name="reroll" />, label: "Toque num dado", detail: "Marca para trocar na próxima rolagem." },
    { icon: <Icon name="check" />, label: "Toque em Resolver", detail: "Para de rolar e usa os dados que estão na mesa." },
    { icon: <Icon name="run" />, label: "Fugir ou Ficar", detail: "Aparece quando você apanha no Olimpo." },
    { icon: <Icon name="cards" />, label: "Toque numa carta", detail: "Vê os detalhes e compra. Depois, toque em Terminar vez." },
  ],
};

export default tutorial;
